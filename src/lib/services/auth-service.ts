import { randomBytes, createHash } from "node:crypto";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import { slugify } from "@/lib/slug";
import { sendEmail } from "@/lib/email";
import { ConfigurationError } from "@/lib/crypto";
import type { RegisterInput } from "@/lib/validations/auth";

const PASSWORD_RESET_TTL_MS = 1000 * 60 * 30; // 30 minutes
const EMAIL_VERIFICATION_TTL_MS = 1000 * 60 * 60 * 24; // 24 hours

export class DuplicateEmailError extends Error {
  constructor() {
    super("An account with this email already exists.");
    this.name = "DuplicateEmailError";
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function uniqueWorkspaceSlug(base: string): Promise<string> {
  const root = slugify(base) || "workspace";
  let candidate = root;
  let suffix = 1;
  // Collisions are rare (per-user workspace at signup) but handled deterministically.
  while (await prisma.workspace.findUnique({ where: { slug: candidate } })) {
    suffix += 1;
    candidate = `${root}-${suffix}`;
  }
  return candidate;
}

/** Creates the user AND their isolated workspace in a single transaction. */
export async function registerUser(input: RegisterInput) {
  const existing = await prisma.user.findUnique({ where: { email: input.email } });
  if (existing) throw new DuplicateEmailError();

  const passwordHash = await bcrypt.hash(input.password, 12);
  const slug = await uniqueWorkspaceSlug(input.name);

  const user = await prisma.$transaction(async (tx) => {
    const created = await tx.user.create({
      data: {
        name: input.name,
        email: input.email,
        passwordHash,
      },
    });
    await tx.workspace.create({
      data: {
        ownerId: created.id,
        name: `${input.name}'s workspace`,
        slug,
      },
    });
    await tx.auditLog.create({
      data: {
        userId: created.id,
        action: "USER_REGISTERED",
        entityType: "User",
        entityId: created.id,
      },
    });
    return created;
  });

  await requestEmailVerification(user.id).catch((error) => {
    if (error instanceof ConfigurationError) {
      console.warn(`[auth] Skipped verification email: ${error.message}`);
      return;
    }
    console.error("[auth] Failed to send verification email", error);
  });

  return user;
}

export async function requestEmailVerification(userId: string) {
  const user = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
  const token = randomBytes(32).toString("hex");
  await prisma.emailVerificationToken.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + EMAIL_VERIFICATION_TTL_MS),
    },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  await sendEmail({
    to: user.email,
    subject: "Verify your Nomad account",
    html: `<p>Hi ${user.name},</p><p>Confirm your email to activate your Nomad account:</p><p><a href="${appUrl}/verify-email?token=${token}">Verify email</a></p><p>This link expires in 24 hours.</p>`,
  });
}

export async function verifyEmail(token: string): Promise<boolean> {
  const tokenHash = hashToken(token);
  const now = new Date();

  return prisma.$transaction(async (tx) => {
    const consumed = await tx.emailVerificationToken.updateMany({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (consumed.count !== 1) return false;

    const record = await tx.emailVerificationToken.findUnique({
      where: { tokenHash },
      select: { userId: true },
    });

    if (!record) return false;

    await tx.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: now },
    });

    return true;
  });
}

/** Always resolves without revealing whether the email exists (anti-enumeration). */
export async function requestPasswordReset(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user) return;

  const token = randomBytes(32).toString("hex");
  await prisma.passwordResetToken.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(token),
      expiresAt: new Date(Date.now() + PASSWORD_RESET_TTL_MS),
    },
  });

  const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  try {
    await sendEmail({
      to: user.email,
      subject: "Reset your Nomad password",
      html: `<p>Hi ${user.name},</p><p>Reset your password using the link below. It expires in 30 minutes.</p><p><a href="${appUrl}/reset-password?token=${token}">Reset password</a></p><p>If you didn't request this, you can ignore this email.</p>`,
    });
  } catch (error) {
    if (error instanceof ConfigurationError) {
      console.warn(`[auth] Skipped password reset email: ${error.message}`);
    } else {
      console.error("[auth] Failed to send password reset email", error);
    }
  }
}

export async function resetPassword(token: string, newPassword: string): Promise<boolean> {
  const tokenHash = hashToken(token);
  const now = new Date();
  const passwordHash = await bcrypt.hash(newPassword, 12);

  return prisma.$transaction(async (tx) => {
    const consumed = await tx.passwordResetToken.updateMany({
      where: {
        tokenHash,
        usedAt: null,
        expiresAt: { gt: now },
      },
      data: { usedAt: now },
    });

    if (consumed.count !== 1) return false;

    const record = await tx.passwordResetToken.findUnique({
      where: { tokenHash },
      select: { userId: true },
    });

    if (!record) return false;

    await tx.user.update({
      where: { id: record.userId },
      data: { passwordHash },
    });

    await tx.auditLog.create({
      data: {
        userId: record.userId,
        action: "PASSWORD_RESET",
        entityType: "User",
        entityId: record.userId,
      },
    });

    return true;
  });
}
