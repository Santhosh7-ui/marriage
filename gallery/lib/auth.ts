export type UserRole = 'guest' | 'admin';

export interface SessionPayload {
  role: UserRole;
  exp: number;
}

export const SESSION_COOKIE_NAME = 'guest_auth';
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30; // 30 days

function getSigningSecret(): string {
  const secret =
    process.env.AUTH_SECRET ||
    process.env.R2_SECRET_ACCESS_KEY ||
    process.env.GUEST_PASSWORD;
  if (!secret) {
    throw new Error('Auth signing secret is not configured');
  }
  return secret;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array | null {
  try {
    const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (str.length % 4)) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return bytes;
  } catch {
    return null;
  }
}

async function getHmacKey(): Promise<CryptoKey> {
  const enc = new TextEncoder();
  return crypto.subtle.importKey(
    'raw',
    enc.encode(getSigningSecret()),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign', 'verify'],
  );
}

export async function signSessionToken(role: UserRole): Promise<string> {
  const payload: SessionPayload = {
    role,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const enc = new TextEncoder();
  const payloadB64 = toBase64Url(enc.encode(JSON.stringify(payload)));
  const key = await getHmacKey();
  const sigBuffer = await crypto.subtle.sign('HMAC', key, enc.encode(payloadB64));
  const sigB64 = toBase64Url(new Uint8Array(sigBuffer));
  return `${payloadB64}.${sigB64}`;
}

export async function verifySessionToken(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const [payloadB64, sigB64] = parts;
  const sigBytes = fromBase64Url(sigB64);
  if (!sigBytes) return null;

  try {
    const enc = new TextEncoder();
    const key = await getHmacKey();
    const sigCopy = new Uint8Array(sigBytes.length);
    sigCopy.set(sigBytes);
    const valid = await crypto.subtle.verify('HMAC', key, sigCopy, enc.encode(payloadB64));
    if (!valid) return null;

    const payloadBytes = fromBase64Url(payloadB64);
    if (!payloadBytes) return null;
    const decoded = JSON.parse(new TextDecoder().decode(payloadBytes)) as SessionPayload;

    if ((decoded.role !== 'guest' && decoded.role !== 'admin') || typeof decoded.exp !== 'number') {
      return null;
    }
    if (Date.now() > decoded.exp) {
      return null;
    }
    return decoded;
  } catch {
    return null;
  }
}

export function extractCookie(cookieHeader: string | null, name: string): string | undefined {
  if (!cookieHeader) return undefined;
  const cookies = cookieHeader.split(';');
  for (const part of cookies) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    if (k === name) {
      return decodeURIComponent(part.slice(idx + 1).trim());
    }
  }
  return undefined;
}

export async function getSessionFromRequest(request: Request): Promise<SessionPayload | null> {
  const token = extractCookie(request.headers.get('cookie'), SESSION_COOKIE_NAME);
  return verifySessionToken(token);
}
