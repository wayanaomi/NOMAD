import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
  scryptSync,
} from "node:crypto";

/**
 * Server-only encryption for credentials.
 *
 * New format:
 * v2.<iv>.<authTag>.<ciphertext>
 *
 * Legacy format:
 * <iv>.<authTag>.<ciphertext>
 *
 * Legacy decryption is retained for compatibility with existing records.
 */

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const LEGACY_SALT = "nomad-token-encryption";

export class ConfigurationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConfigurationError";
  }
}

function getEncryptionSecret(): string {
  const secret = process.env.TOKEN_ENCRYPTION_KEY;

  if (!secret) {
    throw new ConfigurationError(
      "TOKEN_ENCRYPTION_KEY is not configured."
    );
  }

  return secret;
}

function getCurrentKey(): Buffer {
  const secret = getEncryptionSecret();
  const key = Buffer.from(secret, "base64");

  if (
    key.length !== 32 ||
    key.toString("base64") !== secret
  ) {
    throw new ConfigurationError(
      "TOKEN_ENCRYPTION_KEY must be a valid base64-encoded 32-byte key."
    );
  }

  return key;
}

function getLegacyKey(): Buffer {
  return scryptSync(
    getEncryptionSecret(),
    LEGACY_SALT,
    32
  );
}

export function encryptSecret(plaintext: string): string {
  if (!plaintext) {
    throw new Error("Cannot encrypt an empty secret.");
  }

  const key = getCurrentKey();
  const iv = randomBytes(IV_LENGTH);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return [
    "v2",
    iv.toString("base64"),
    authTag.toString("base64"),
    ciphertext.toString("base64"),
  ].join(".");
}

function decryptWithKey(
  ivB64: string,
  authTagB64: string,
  ciphertextB64: string,
  key: Buffer
): string {
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(authTagB64, "base64");
  const ciphertext = Buffer.from(ciphertextB64, "base64");

  if (
    iv.length !== IV_LENGTH ||
    authTag.length !== 16 ||
    ciphertext.length === 0
  ) {
    throw new Error("Malformed encrypted payload.");
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const plaintext = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return plaintext.toString("utf8");
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(".");

  if (parts.length === 4 && parts[0] === "v2") {
    const [, iv, authTag, ciphertext] = parts;

    return decryptWithKey(
      iv,
      authTag,
      ciphertext,
      getCurrentKey()
    );
  }

  if (parts.length === 3) {
    const [iv, authTag, ciphertext] = parts;

    return decryptWithKey(
      iv,
      authTag,
      ciphertext,
      getLegacyKey()
    );
  }

  throw new Error("Unsupported encrypted payload format.");
}
