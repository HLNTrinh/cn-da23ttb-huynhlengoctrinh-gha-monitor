import AdminAccount from '../models/AdminAccount.js';
import AuditLog from '../models/AuditLog.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';
import logger from '../utils/logger.js';
import {
  clearAdminSessionCookie,
  createAdminSessionCookie,
  hashAdminPassword,
  readAdminSession,
  verifyAdminPassword
} from '../services/adminAuthService.js';

function validPassword(password) {
  return typeof password === 'string' &&
    password.length >= 14 &&
    password.length <= 256 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password);
}

const failedLogins = new Map();
const failedPasswordChanges = new Map();
const loginWindowMs = 15 * 60 * 1000;
const maxFailedLogins = 5;
const passwordChangeWindowMs = 15 * 60 * 1000;
const maxFailedPasswordChanges = 5;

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

function getPasswordChangeAttempt(key) {
  const now = Date.now();
  for (const [attemptKey, attempt] of failedPasswordChanges) {
    if (attempt.resetAt <= now) failedPasswordChanges.delete(attemptKey);
  }
  if (failedPasswordChanges.size > 10000) failedPasswordChanges.clear();

  const attempt = failedPasswordChanges.get(key);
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
  const body = req.body ?? {};
  const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
  const newPassword = body.newPassword;
  if (!validPassword(newPassword)) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_NEW_PASSWORD',
      message: 'Mật khẩu mới cần tối thiểu 14 ký tự, gồm chữ hoa, chữ thường và chữ số.'
    });
  }
  if (!currentPassword || currentPassword.length > 256) {
    return res.status(400).json({
      success: false,
      code: 'INVALID_CURRENT_PASSWORD',
      message: 'Vui lòng nhập mật khẩu hiện tại.'
    });
  }
  if (currentPassword === newPassword) {
    return res.status(400).json({
      success: false,
      code: 'PASSWORD_UNCHANGED',
      message: 'Mật khẩu mới phải khác mật khẩu hiện tại.'
    });
  }

  const attemptKey = `${req.ip || 'unknown'}:${session?.email || 'unknown'}`;
  const attempt = getPasswordChangeAttempt(attemptKey);
  if (attempt?.failures >= maxFailedPasswordChanges) {
    res.setHeader('Retry-After', String(Math.ceil((attempt.resetAt - Date.now()) / 1000)));
    return res.status(429).json({
      success: false,
      code: 'PASSWORD_CHANGE_RATE_LIMITED',
      message: 'Bạn đã thử quá nhiều lần. Vui lòng đợi 15 phút rồi thử lại.'
    });
  }

  const account = session
    ? await AdminAccount.findOne({ email: session.email, active: true }).select('+passwordHash')
    : null;
  if (!account) {
    return res.status(401).json({
      success: false,
      code: 'ADMIN_SESSION_INVALID',
      message: 'Phiên quản trị không hợp lệ. Vui lòng đăng nhập lại.'
    });
  }
  if (!(await verifyAdminPassword(currentPassword, account.passwordHash))) {
    const now = Date.now();
    failedPasswordChanges.set(attemptKey, {
      failures: (attempt?.failures ?? 0) + 1,
      resetAt: attempt?.resetAt ?? now + passwordChangeWindowMs
    });
    return res.status(401).json({
      success: false,
      code: 'CURRENT_PASSWORD_INCORRECT',
      message: 'Mật khẩu hiện tại không chính xác.'
    });
  }

  failedPasswordChanges.delete(attemptKey);
  try {
    account.passwordHash = await hashAdminPassword(newPassword);
    account.sessionVersion += 1;
    await account.save();
    await AuditLog.create({ actorLogin: account.email, action: 'admin.password.changed' });
    res.append('Set-Cookie', createAdminSessionCookie(account.email, account.sessionVersion));
    return sendSuccess(res, { changed: true });
  } catch (error) {
    logger.error('Không thể đổi mật khẩu tài khoản quản trị', error);
    return res.status(500).json({
      success: false,
      code: 'PASSWORD_CHANGE_FAILED',
      message: 'Không thể đổi mật khẩu lúc này. Vui lòng thử lại.'
    });
  }
});

export const logoutAdmin = asyncHandler(async (req, res) => {
  const session = readAdminSession(req);
  if (session) await AuditLog.create({ actorLogin: session.email, action: 'admin.logout' });
  clearAdminSessionCookie(res);
  sendSuccess(res, { loggedOut: true });
});
