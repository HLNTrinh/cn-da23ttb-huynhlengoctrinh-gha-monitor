import { getAuthConfiguration, readSession } from '../services/authService.js';
import { getGitHubAccess } from '../services/adminService.js';
import { getActiveAdminAccount, readAdminSession } from '../services/adminAuthService.js';

export default async function authMiddleware(req, res, next) {
  try {
    const adminSession = readAdminSession(req);
    if (adminSession) {
      const adminAccount = await getActiveAdminAccount(adminSession);
      if (!adminAccount) {
        return res.status(401).json({ success: false, message: 'Admin session expired. Please sign in again.' });
      }
      return res.status(403).json({
        success: false,
        message: 'Admin accounts cannot access developer monitoring APIs'
      });
    }
  } catch (error) {
    return next(error);
  }

  const configuration = getAuthConfiguration();
  if (configuration.enabled) {
    if (!configuration.configured) {
      return res.status(503).json({
        success: false,
        message: `GitHub login is not configured. Missing: ${configuration.missing.join(', ')}`
      });
    }
    const session = readSession(req);
    if (!session) {
      return res.status(401).json({ success: false, message: 'GitHub login required' });
    }
    try {
      const access = await getGitHubAccess(session.login);
      if (!access) {
        return res.status(401).json({ success: false, message: 'GitHub account is disabled or not authorized' });
      }
      req.user = { ...session, ...access };
    } catch (error) {
      return next(error);
    }
    return next();
  }

  const apiKey = process.env.API_KEY;
  if (!apiKey) return next();
  const authorization = req.get('authorization') ?? '';
  if (authorization !== `Bearer ${apiKey}`) {
    return res.status(401).json({ success: false, message: 'Invalid or missing API key' });
  }
  return next();
}
