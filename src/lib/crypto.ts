import crypto from "crypto";

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;
const PAYLOAD_VERSION = "v1";

function deriveEncryptionKey(): Buffer {
  const byokKey = process.env.BYOK_ENCRYPTION_KEY?.trim();
  if (byokKey) {
    if (/^[0-9a-fA-F]{64}$/.test(byokKey)) {
      return Buffer.from(byokKey, "hex");
    }

    if (/^[A-Za-z0-9+/]+={0,2}$/.test(byokKey) && byokKey.length >= 43 && byokKey.length <= 44) {
      const decoded = Buffer.from(byokKey, "base64");
      if (decoded.length === 32) {
        return decoded;
      }
    }

    return crypto.createHash("sha256").update(byokKey, "utf8").digest();
  }

  const clerkSecret = process.env.CLERK_SECRET_KEY?.trim();
  if (clerkSecret) {
    return crypto
      .createHash("sha256")
      .update(`omnivibe-byok:${clerkSecret}`, "utf8")
      .digest();
  }

  throw new Error(
    "BYOK encryption key is not configured. Set BYOK_ENCRYPTION_KEY or CLERK_SECRET_KEY.",
  );
}

export function encryptSecret(plaintext: string): string {
  const trimmed = plaintext.trim();
  if (!trimmed) {
    throw new Error("Cannot encrypt an empty secret");
  }

  const key = deriveEncryptionKey();
  const iv = crypto.randomBytes(IV_LENGTH);
  const cipher = crypto.createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(trimmed, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    PAYLOAD_VERSION,
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== PAYLOAD_VERSION) {
    throw new Error("Invalid encrypted secret payload format");
  }

  const [, ivB64, authTagB64, ciphertextB64] = parts;
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(authTagB64, "base64");
  const ciphertext = Buffer.from(ciphertextB64, "base64");

  if (iv.length !== IV_LENGTH || authTag.length !== AUTH_TAG_LENGTH) {
    throw new Error("Corrupted encrypted secret metadata");
  }

  const key = deriveEncryptionKey();
  const decipher = crypto.createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}

export function maskApiKey(apiKey: string): string {
  const trimmed = apiKey.trim();
  if (!trimmed) return "";

  if (trimmed.length <= 4) {
    return "*".repeat(trimmed.length);
  }

  if (trimmed.length <= 12) {
    return `${trimmed.slice(0, 3)}...${trimmed.slice(-3)}`;
  }

  return `${trimmed.slice(0, 6)}...${trimmed.slice(-4)}`;
}
