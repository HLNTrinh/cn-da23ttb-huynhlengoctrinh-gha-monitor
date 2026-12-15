import AdminUser from '../models/AdminUser.js';
import AlertRule from '../models/AlertRule.js';
import AuditLog from '../models/AuditLog.js';
import Notification from '../models/Notification.js';
import Repository from '../models/Repository.js';

export async function getGitHubAccess(login) {
  const user = await AdminUser.findOne({ githubLogin: login.toLowerCase(), active: true })
    .select('role name avatarUrl').lean();
  return user ? { role: user.role ?? 'viewer', name: user.name, avatarUrl: user.avatarUrl } : null;
}

export async function recordAudit(req, action, target = '', details = {}) {
  return AuditLog.create({
    actorLogin: req.user?.login ?? 'system',
    action,
    target,
    details
  });
}

export async function evaluateAlertRules(run) {
  if (!run || run.status !== 'completed' || !run.conclusion) return [];
  const repository = await Repository.findById(run.repository).select('enabled monitoringEnabled').lean();
  if (!repository || !repository.enabled || repository.monitoringEnabled === false) return [];

  const rules = await AlertRule.find({
    enabled: true,
    $and: [
      { $or: [{ repository: null }, { repository: run.repository }] },
      { $or: [{ branch: '' }, { branch: run.branch }] },
      { $or: [{ triggerOn: 'any' }, { triggerOn: run.conclusion }] }
    ]
  }).lean();

  const notifications = [];
  for (const rule of rules) {
    const dedupeKey = `${rule._id}:${run.githubId}:${run.runAttempt ?? 1}:${run.conclusion}`;
    try {
      notifications.push(await Notification.create({
        dedupeKey,
        rule: rule._id,
        run: run._id,
        repository: run.repository,
        conclusion: run.conclusion,
        message: `${run.name || `Workflow run #${run.runNumber}`} ${run.conclusion} on ${run.branch || 'unknown branch'}`
      }));
    } catch (error) {
      if (error.code !== 11000) throw error;
    }
  }
  return notifications;
}
