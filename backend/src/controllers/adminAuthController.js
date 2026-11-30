import AdminAccount from '../models/AdminAccount.js';
import AuditLog from '../models/AuditLog.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';
import {
  clearAdminSessionCookie,
  createAdminSessionCookie,
  hashAdminPassword,
  readAdminSession,
  verifyAdminPassword
} from '../services/adminAuthService.js';

function validPassword(password) {
  return typeof password === 'string' && password.length >= 14 && password.length <= 256;
}

const failedLogins = new Map();
const loginWindowMs = 15 * 60 * 1000;
const maxFailedLogins = 5;

function getLoginAttempt(ip) {
  const now = Date.now();
  for (const [key, attempt] of failedLogins) {
    if (attempt.resetAt <= now) failedLogins.delete(key);
  }
  if (failedLogins.size > 10000) failedLogins.clear();

  const attempt = failedLogins.get(ip);
  if (!attempt || attempt.resetAt <= now) return null;
  return attempt;
}

export const getAdminSession = asyncHandler(async (req, res) => {
  const session = readAdminSession(req);
  const account = session
    ? await AdminAccount.findOne({ email: session.email, active: true }).select('email lastLoginAt sessionVersion').lean()
    : null;
  const authenticated = Boolean(account && account.sessionVersion === session.sessionVersion);
  sendSuccess(res, { authenticated, user: authenticated ? { email: account.email } : null });
});

export const loginAdmin = asyncHandler(async (req, res) => {
  const ip = req.ip || 'unknown';
  const attempt = getLoginAttempt(ip);
  if (attempt?.failures >= maxFailedLogins) {
    res.setHeader('Retry-After', String(Math.ceil((attempt.resetAt - Date.now()) / 1000)));
    return res.status(429).json({ success: false, message: 'Quá nhiều lần đăng nhập thất bại. Hãy thử lại sau 15 phút.' });
  }

  const email = typeof req.body.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  const password = typeof req.body.password === 'string' ? req.body.password : '';
  if (email.length > 254 || password.length > 256) {
    failedLogins.set(ip, { failures: (attempt?.failures ?? 0) + 1, resetAt: attempt?.resetAt ?? Date.now() + loginWindowMs });
    return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không chính xác' });
  }
  const account = await AdminAccount.findOne({ email, active: true }).select('+passwordHash');
  if (!account || !(await verifyAdminPassword(password, account.passwordHash))) {
    failedLogins.set(ip, { failures: (attempt?.failures ?? 0) + 1, resetAt: attempt?.resetAt ?? Date.now() + loginWindowMs });
    return res.status(401).json({ success: false, message: 'Email hoặc mật khẩu không chính xác' });
  }

  failedLogins.delete(ip);
  account.lastLoginAt = new Date();
  await account.save();
  await AuditLog.create({ actorLogin: account.email, action: 'admin.login' });
  res.append('Set-Cookie', createAdminSessionCookie(account.email, account.sessionVersion));
  sendSuccess(res, { authenticated: true, user: { email: account.email } });
});

export const changeAdminPassword = asyncHandler(async (req, res) => {
  const session = readAdminSession(req);
  const currentPassword = typeof req.body.currentPassword === 'string' ? req.body.currentPassword : '';
  const newPassword = req.body.newPassword;
  if (!validPassword(newPassword)) {
    return res.status(400).json({ success: false, message: 'Mật khẩu mới cần từ 14 đến 256 ký tự' });
  }
  const account = session
    ? await AdminAccount.findOne({ email: session.email, active: true }).select('+passwordHash')
    : null;
  if (!account || !(await verifyAdminPassword(currentPassword, account.passwordHash))) {
    return res.status(401).json({ success: false, message: 'Mật khẩu hiện tại không chính xác' });
  }
  account.passwordHash = await hashAdminPassword(newPassword);
  account.sessionVersion += 1;
  await account.save();
  await AuditLog.create({ actorLogin: account.email, action: 'admin.password.changed' });
  res.append('Set-Cookie', createAdminSessionCookie(account.email, account.sessionVersion));
  sendSuccess(res, { changed: true });
});

export const logoutAdmin = asyncHandler(async (req, res) => {
  const session = readAdminSession(req);
  if (session) await AuditLog.create({ actorLogin: session.email, action: 'admin.logout' });
  clearAdminSessionCookie(res);
  sendSuccess(res, { loggedOut: true });
});
