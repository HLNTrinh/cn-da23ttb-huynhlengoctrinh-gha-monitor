import { createHmac, randomBytes, scrypt as scryptCallback, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import bcrypt from 'bcryptjs';
import AdminAccount from '../models/AdminAccount.js';

const scrypt = promisify(scryptCallback);
const cookieName = 'gha_admin_session';
const sessionLifetimeSeconds = 60 * 60 * 8;

function getSessionSecret() {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) throw new Error('SESSION_SECRET must contain at least 32 characters');
  return secret;
}

function sign(value) {
  return createHmac('sha256', getSessionSecret()).update(value).digest('base64url');
}

function safeEqual(left, right) {
  const a = Buffer.from(left);
  const b = Buffer.from(right);
  return a.length === b.length && timingSafeEqual(a, b);
}

export async function hashAdminPassword(password) {
  return bcrypt.hash(password, 12);
}

export async function verifyAdminPassword(password, encodedHash) {
  if (typeof encodedHash !== 'string' || typeof password !== 'string' || password.length > 256) {
    return false;
  }
  if (/^\$2[aby]\$/.test(encodedHash)) {
    return bcrypt.compare(password, encodedHash);
  }

  const [algorithm, saltValue, keyValue] = encodedHash.split('$');
  if (algorithm !== 'scrypt' || !saltValue || !keyValue) return false;
  const salt = Buffer.from(saltValue, 'base64url');
  const expected = Buffer.from(keyValue, 'base64url');
  if (salt.length !== 16 || expected.length !== 64) return false;
  const actual = await scrypt(password, salt, expected.length);
  return safeEqual(actual, expected);
}

export async function initializeAdminAccount() {
  if (await AdminAccount.exists({})) return;

  const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD;
  if (!email && !password) {
    return 'missing-config';
  }
  if (!email || !password) {
    throw new Error('ADMIN_EMAIL and ADMIN_PASSWORD must both be set to create the initial admin account');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL must be a valid email address');
  }
  if (password.length < 14 || password.length > 256) {
    throw new Error('ADMIN_PASSWORD must contain 14 to 256 characters');
  }

  try {
    await AdminAccount.create({ email, passwordHash: await hashAdminPassword(password) });
    return 'created';
  } catch (error) {
    if (error.code === 11000 && await AdminAccount.exists({})) return 'existing';
    throw error;
  }
}

export function createAdminSessionCookie(email, sessionVersion = 0) {
  const payload = Buffer.from(JSON.stringify({
    email,
    sessionVersion,
    expiresAt: Math.floor(Date.now() / 1000) + sessionLifetimeSeconds
  })).toString('base64url');
  const value = `${payload}.${sign(payload)}`;
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${cookieName}=${encodeURIComponent(value)}; Path=/api; HttpOnly; SameSite=Lax; Max-Age=${sessionLifetimeSeconds}${secure}`;
}

export function readAdminSession(req) {
  const cookie = (req.get('cookie') ?? '').split(';')
    .map((part) => part.trim())
    .find((part) => part.startsWith(`${cookieName}=`));
  if (!cookie) return null;

  let value;
  try {
    value = decodeURIComponent(cookie.slice(cookieName.length + 1));
  } catch {
    return null;
  }
  const separator = value.lastIndexOf('.');
  if (separator < 1) return null;

  const payload = value.slice(0, separator);
  if (!safeEqual(value.slice(separator + 1), sign(payload))) return null;

  try {
    const session = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (typeof session.email !== 'string' ||
      typeof session.sessionVersion !== 'number' ||
      typeof session.expiresAt !== 'number' ||
      session.expiresAt <= Math.floor(Date.now() / 1000)) return null;
    return session;
  } catch {
    return null;
  }
}

export async function getActiveAdminAccount(session) {
  if (!session) return null;
  const account = await AdminAccount.findOne({ email: session.email, active: true })
    .select('email sessionVersion lastLoginAt').lean();
  return account?.sessionVersion === session.sessionVersion ? account : null;
}

export function clearAdminSessionCookie(res) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  res.append('Set-Cookie', `${cookieName}=; Path=/api; HttpOnly; SameSite=Lax; Max-Age=0${secure}`);
}
