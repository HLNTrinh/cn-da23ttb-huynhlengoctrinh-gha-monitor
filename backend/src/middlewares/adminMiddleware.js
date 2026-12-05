import AdminAccount from '../models/AdminAccount.js';
import { readAdminSession } from '../services/adminAuthService.js';

export default async function adminMiddleware(req, res, next) {
  try {
    const session = readAdminSession(req);
    const account = session
      ? await AdminAccount.findOne({ email: session.email, active: true }).select('email sessionVersion').lean()
      : null;
    if (account && account.sessionVersion !== session.sessionVersion) {
      return res.status(401).json({ success: false, message: 'Admin session expired. Please sign in again.' });
    }
    if (!account && req.user?.role !== 'admin') {
      return res.status(401).json({ success: false, message: 'Admin login required' });
    }
    if (account) req.user = { login: account.email, email: account.email };
    return next();
  } catch (error) {
    return next(error);
  }
}
