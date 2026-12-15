import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { authConfig } from "@/auth.config";
import { prisma } from "@/lib/db";
import { loginSchema } from "@/lib/validations/auth";

/**
 * Full, Node-only NextAuth config (Prisma + bcrypt). Never import this from
 * middleware.ts or any edge-runtime file — use auth.config.ts there instead.
 */
export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        email: { label: "Email" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const parsed = loginSchema.safeParse(credentials);
        if (!parsed.success) return null;
        const { email, password } = parsed.data;

        const user = await prisma.user.findUnique({
          where: { email },
          include: { workspace: true },
        });
        if (!user?.workspace || user.workspace.deletionRequestedAt) return null;

        const passwordValid = await bcrypt.compare(password, user.passwordHash);
        if (!passwordValid) return null;

        if (!user.emailVerifiedAt) {
          // Signing in is still allowed; the UI prompts for verification.
          // Blocking sign-in entirely on unverified email would lock users
          // out if transactional email isn't configured yet.
        }

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          workspaceId: user.workspace?.id,
        };
      },
    }),
  ],
});
