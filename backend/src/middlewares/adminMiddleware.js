import AdminAccount from '../models/AdminAccount.js';
import { readAdminSession } from '../services/adminAuthService.js';

export default async function adminMiddleware(req, res, next) {
  try {
    const session = readAdminSession(req);
    const account = session
      ? await AdminAccount.findOne({ email: session.email, active: true }).select('email sessionVersion').lean()
      : null;
    if (account && account.sessionVersion !== session.sessionVersion) {
      return res.status(401).json({
        success: false,
        code: 'ADMIN_SESSION_EXPIRED',
        message: 'Phiên quản trị đã hết hạn. Vui lòng đăng nhập lại.'
      });
    }
    if (!account) {
      return res.status(401).json({
        success: false,
        code: 'ADMIN_LOGIN_REQUIRED',
        message: 'Vui lòng đăng nhập tài khoản quản trị.'
      });
    }
    if (account) req.user = { login: account.email, email: account.email };
    return next();
  } catch (error) {
    return next(error);
  }
}
