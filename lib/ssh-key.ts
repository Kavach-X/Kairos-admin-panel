/**
 * Browser-side check of an SSH public key. Same rule as the backend (edge-backend remote-access.schema.ts):
 * one line, ssh-ed25519 or ecdsa-sha2-nistp256, no option prefix. The backend checks again.
 */
export const SSH_KEY_REGEX = /^(ssh-ed25519|ecdsa-sha2-nistp256) [A-Za-z0-9+/=]+( [A-Za-z0-9@._-]+)?$/;

export const KEY_HELP = "Generate one with `ssh-keygen -t ed25519`.";

export type ParsedSshKey = { type: string; fingerprint: string; comment: string | null; normalized: string };

export async function parseSshPublicKey(raw: string): Promise<{ key?: ParsedSshKey; error?: string }> {
  const text = raw.replace(/\s+$/, "");
  if (!text) return {};
  if (/[\r\n]/.test(text)) return { error: "Paste one key on a single line." };
  if (/^(ssh-rsa|ssh-dss|ecdsa-sha2-nistp(384|521)|sk-)/.test(text)) {
    return { error: `This key type is not accepted. ${KEY_HELP}` };
  }
  if (!SSH_KEY_REGEX.test(text)) {
    return { error: `Not a valid public key. Use an ed25519 or ecdsa-sha2-nistp256 key without options (no "command=" or "from="). ${KEY_HELP}` };
  }
  const [type, blob, comment] = text.split(" ");
  let bytes: Uint8Array;
  try {
    bytes = Uint8Array.from(atob(blob), (c) => c.charCodeAt(0));
  } catch {
    return { error: "The key text is not valid base64." };
  }
  if (bytes.length < 8) return { error: "The key is too short." };
  const nameLen = new DataView(bytes.buffer).getUint32(0);
  const name = new TextDecoder().decode(bytes.subarray(4, 4 + nameLen));
  if (nameLen > bytes.length - 4 || name !== type) return { error: "The key type does not match the key data." };
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes as BufferSource));
  const fingerprint = "SHA256:" + btoa(String.fromCharCode(...digest)).replace(/=+$/, "");
  return { key: { type, fingerprint, comment: comment ?? null, normalized: text } };
}
