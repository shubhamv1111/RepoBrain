import "server-only";
import { createCipheriv, createHmac, randomBytes } from "node:crypto";

/**
 * Encrypt a GitHub token so that only the backend can read it (see backend/security.py).
 * It travels through the session and the browser in this form and is bound to one user.
 */
export function sealGitHubToken(token: string, userId: string): string | undefined {
  const secret = process.env.BACKEND_JWT_SECRET;
  if (!secret) return undefined;
  const key = createHmac("sha256", secret).update("repobrain-github-token").digest();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv).setAAD(Buffer.from(userId));
  return Buffer.concat([iv, cipher.update(token, "utf8"), cipher.final(), cipher.getAuthTag()]).toString("base64url");
}
