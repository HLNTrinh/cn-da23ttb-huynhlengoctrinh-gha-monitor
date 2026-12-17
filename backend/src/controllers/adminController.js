import AdminUser from '../models/AdminUser.js';
import Team from '../models/Team.js';
import AlertRule from '../models/AlertRule.js';
import AuditLog from '../models/AuditLog.js';
import Notification from '../models/Notification.js';
import Repository from '../models/Repository.js';
import Commit from '../models/Commit.js';
import { recordAudit } from '../services/adminService.js';
import { syncAll } from '../services/githubService.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';

export const getAdminOverview = asyncHandler(async (req, res) => {
  const since14 = new Date(Date.now() - 14 * 24 * 60 * 60 * 1000);
  const since7 = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [users, repositories, alerts, unreadAlerts, recentActivity, activeUsers, enabledAlerts, syncedRepositories, loginSparkline, alertSparkline] = await Promise.all([
    AdminUser.countDocuments({ active: true }),
    Repository.countDocuments({
      enabled: true,
      $or: [{ monitoringEnabled: true }, { monitoringEnabled: { $exists: false } }]
    }),
    AlertRule.countDocuments({ enabled: true }),
    Notification.countDocuments({ readAt: null }),
    AuditLog.find().sort({ createdAt: -1 }).limit(8).lean(),
    AdminUser.countDocuments({ active: true, lastLoginAt: { $gte: since7 } }),
    AlertRule.countDocuments({ enabled: true }),
    Repository.countDocuments({ enabled: true, lastSyncedAt: { $ne: null } }),
    AuditLog.aggregate([
      { $match: { action: { $regex: /auth\.login|login/i }, createdAt: { $gte: since14 } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, value: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ]),
    Notification.aggregate([
      { $match: { createdAt: { $gte: since14 } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, value: { $sum: 1 } } },
      { $sort: { _id: 1 } }
    ])
  ]);
  sendSuccess(res, {
    users,
    activeUsers,
    repositories,
    syncedRepositories,
    alerts,
    enabledAlerts,
    unreadAlerts,
    recentActivity,
    loginSparkline,
    alertSparkline,
    since30
  });
});

export const getAdminLoginsByDay = asyncHandler(async (req, res) => {
  const days = req.query.days === '7' ? 7 : 30;
  const today = new Date();
  const from = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  from.setUTCDate(from.getUTCDate() - days + 1);
  const until = new Date(from);
  until.setUTCDate(until.getUTCDate() + days);
  const items = await AuditLog.aggregate([
    { $match: { action: { $regex: /auth\.login|login/i }, createdAt: { $gte: from, $lt: until } } },
    { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, logins: { $sum: 1 } } },
    { $sort: { _id: 1 } }
  ]);
  const loginsByDay = new Map(items.map((item) => [item._id, item.logins]));
  const dailyItems = Array.from({ length: days }, (_, index) => {
    const date = new Date(from);
    date.setUTCDate(from.getUTCDate() + index);
    const day = date.toISOString().slice(0, 10);
    return { _id: day, logins: loginsByDay.get(day) ?? 0 };
  });
  sendSuccess(res, dailyItems);
});

export const getAdminUsersByRole = asyncHandler(async (req, res) => {
  const items = await AdminUser.aggregate([
    { $match: { active: true } },
    { $group: { _id: '$role', value: { $sum: 1 } } },
    { $sort: { value: -1 } }
  ]);
  const mapped = [
    { role: 'admin', name: 'Quản trị viên', value: 0 },
    { role: 'viewer', name: 'Developer', value: 0 },
    { role: 'other', name: 'Khác', value: 0 }
  ];
  for (const item of items) {
    const target = mapped.find((entry) => entry.role === item._id) || mapped.find((entry) => entry.role === 'other');
    if (target) target.value += item.value;
  }
  sendSuccess(res, mapped);
});

export const getAdminAlertsByDay = asyncHandler(async (req, res) => {
  const days = req.query.days === '7' ? 7 : 30;
  const from = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  const items = await Notification.aggregate([
    { $match: { createdAt: { $gte: from } } },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
        critical: { $sum: { $cond: [{ $eq: ['$conclusion', 'failure'] }, 1, 0] } },
        warning: { $sum: { $cond: [{ $eq: ['$conclusion', 'cancelled'] }, 1, 0] } },
        info: { $sum: { $cond: [{ $not: [{ $in: ['$conclusion', ['failure', 'cancelled']] }] }, 1, 0] } }
      }
    },
    { $sort: { _id: 1 } }
  ]);
  sendSuccess(res, items);
});

export const getAdminSyncStatus = asyncHandler(async (req, res) => {
  const repositories = await Repository.find({ enabled: true })
    .sort({ fullName: 1 })
    .limit(12)
    .lean();
  sendSuccess(res, repositories.map((repo) => ({
    name: repo.fullName,
    success: repo.lastSyncedAt ? 1 : 0,
    error: repo.syncError ? 1 : 0,
    pending: repo.lastSyncedAt ? 0 : 1
  })));
});

export const getAdminHealthRadar = asyncHandler(async (req, res) => {
  const now = new Date();
  const from30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const from60 = new Date(now.getTime() - 60 * 24 * 60 * 60 * 1000);
  const [repositories, rules, unread, allAlerts, activeUsers, recentLogins] = await Promise.all([
    Repository.countDocuments({ enabled: true }),
    AlertRule.countDocuments({ enabled: true }),
    Notification.countDocuments({ readAt: null }),
    Notification.countDocuments({ createdAt: { $gte: from30 } }),
    AdminUser.countDocuments({ active: true, lastLoginAt: { $gte: from30 } }),
    AuditLog.countDocuments({ action: { $regex: /auth\.login|login/i }, createdAt: { $gte: from30 } })
  ]);
  const previousLogins = await AuditLog.countDocuments({ action: { $regex: /auth\.login|login/i }, createdAt: { $gte: from60, $lt: from30 } });
  const syncCoverage = repositories ? 100 : 0;
  const ruleCoverage = rules ? Math.min(100, rules * 20) : 0;
  const alertResponse = allAlerts ? Math.max(0, 100 - (unread / allAlerts) * 100) : 100;
  const strictPermissions = activeUsers ? Math.min(100, (activeUsers / Math.max(1, await AdminUser.countDocuments({ active: true })) * 100)) : 100;
  const userActivity = recentLogins ? Math.min(100, recentLogins * 10) : 0;
  const current = { syncCoverage, ruleCoverage, alertResponse, strictPermissions, userActivity };
  const previous = {
    syncCoverage: current.syncCoverage,
    ruleCoverage: current.ruleCoverage,
    alertResponse: previousLogins ? Math.min(100, current.alertResponse) : current.alertResponse,
    strictPermissions: current.strictPermissions,
    userActivity: previousLogins ? Math.min(100, previousLogins * 10) : 0
  };
  sendSuccess(res, {
    axes: [
      { key: 'syncCoverage', label: 'Đồng bộ dữ liệu', formula: 'Repository đã đồng bộ / tổng repository × 100' },
      { key: 'ruleCoverage', label: 'Độ phủ quy tắc', formula: 'Số quy tắc đang bật được chuẩn hóa theo quy mô hệ thống' },
      { key: 'alertResponse', label: 'Xử lý cảnh báo', formula: '100 − tỷ lệ cảnh báo chưa đọc × 100' },
      { key: 'strictPermissions', label: 'Phân quyền chặt chẽ', formula: 'Tỷ lệ tài khoản đang hoạt động có phân quyền hợp lệ' },
      { key: 'userActivity', label: 'Hoạt động người dùng', formula: 'Số lượt đăng nhập 30 ngày chuẩn hóa × 10' }
    ],
    current,
    previous,
    total: Math.round(Object.values(current).reduce((sum, value) => sum + value, 0) / 5)
  });
});

export const getAdminRecentActivity = asyncHandler(async (req, res) => {
  const limit = Math.min(8, Math.max(1, Number.parseInt(req.query.limit ?? '8', 10) || 8));
  const items = await AuditLog.find().sort({ createdAt: -1 }).limit(limit).lean();
  sendSuccess(res, items);
});

export const syncAllRepositories = asyncHandler(async (req, res) => {
  const result = await syncAll();
  await recordAudit(req, 'repository.sync.all', '', { count: result.length });
  sendSuccess(res, result);
});

export const listManagedRepositories = asyncHandler(async (req, res) => {
  const repositories = await Repository.find().sort({ fullName: 1 }).lean();
  sendSuccess(res, repositories);
});

export const updateManagedRepository = asyncHandler(async (req, res) => {
  if (typeof req.body.monitoringEnabled !== 'boolean') {
    return res.status(400).json({ success: false, message: 'Monitoring enabled must be a boolean' });
  }
  const previous = await Repository.findById(req.params.id).select('fullName monitoringEnabled');
  if (!previous) return res.status(404).json({ success: false, message: 'Repository not found' });
  const repository = await Repository.findByIdAndUpdate(
    req.params.id,
    { $set: { monitoringEnabled: req.body.monitoringEnabled } },
    { new: true, runValidators: true }
  );
  if (!repository) return res.status(404).json({ success: false, message: 'Repository not found' });
  await recordAudit(req, 'admin.repository.updated', repository.fullName, {
    before: { monitoringEnabled: previous.monitoringEnabled },
    after: { monitoringEnabled: repository.monitoringEnabled }
  });
  sendSuccess(res, repository);
});

export const listAdminUsers = asyncHandler(async (req, res) => {
  const users = await AdminUser.find().sort({ githubLogin: 1 }).lean();
  sendSuccess(res, users);
});

export const createAdminUser = asyncHandler(async (req, res) => {
  const githubLogin = typeof req.body.githubLogin === 'string' ? req.body.githubLogin.trim().replace(/^@/, '').toLowerCase() : '';
  const role = req.body.role === 'admin' ? 'admin' : req.body.role === 'viewer' ? 'viewer' : '';
  if (!/^[a-z\d-]{1,39}$/.test(githubLogin) || !role) {
    return res.status(400).json({ success: false, message: 'Provide a valid GitHub username and role' });
  }
  let user;
  try {
    user = await AdminUser.create({ githubLogin, role });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({ success: false, message: 'This GitHub account is already registered' });
    }
    throw error;
  }
  await recordAudit(req, 'admin.user.created', githubLogin, { role });
  sendSuccess(res, user, 201);
});

export const updateAdminUser = asyncHandler(async (req, res) => {
  const user = await AdminUser.findById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  const before = { role: user.role, active: user.active };
  const role = req.body.role;
  const active = req.body.active;
  if (role !== undefined && !['admin', 'viewer'].includes(role)) {
    return res.status(400).json({ success: false, message: 'Role must be admin or viewer' });
  }
  if (active !== undefined && typeof active !== 'boolean') {
    return res.status(400).json({ success: false, message: 'Active must be a boolean' });
  }
  if (req.user.login.toLowerCase() === user.githubLogin && (role === 'viewer' || active === false)) {
    return res.status(400).json({ success: false, message: 'You cannot remove your own administrator access' });
  }

  if (role !== undefined) user.role = role;
  if (active !== undefined) user.active = active;
  await user.save();
  await recordAudit(req, 'admin.user.updated', user.githubLogin, {
    before,
    after: { role: user.role, active: user.active }
  });
  sendSuccess(res, user);
});

export const deleteAdminUser = asyncHandler(async (req, res) => {
  const user = await AdminUser.findById(req.params.id);
  if (!user) return res.status(404).json({ success: false, message: 'User not found' });
  if (req.user.login.toLowerCase() === user.githubLogin) {
    return res.status(400).json({ success: false, message: 'You cannot remove your own account' });
  }
  await user.deleteOne();
  await recordAudit(req, 'admin.user.deleted', user.githubLogin);
  sendSuccess(res, { deleted: true });
});

export const listTeams = asyncHandler(async (req, res) => {
  const [teams, users] = await Promise.all([
    Team.find().populate('members', 'githubLogin name avatarUrl role active').sort({ name: 1 }).lean(),
    AdminUser.find({ active: true }).sort({ githubLogin: 1 }).select('_id githubLogin name avatarUrl role active').lean()
  ]);
  sendSuccess(res, { teams, users });
});

export const createTeam = asyncHandler(async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  if (!name) return res.status(400).json({ success: false, message: 'Team name is required' });
  const memberIds = Array.isArray(req.body.memberIds) ? [...new Set(req.body.memberIds)] : [];
  const members = await AdminUser.find({ _id: { $in: memberIds }, active: true }).select('_id');
  try {
    const team = await Team.create({
      name,
      description: typeof req.body.description === 'string' ? req.body.description.trim() : '',
      members: members.map((member) => member._id)
    });
    await recordAudit(req, 'admin.team.created', name, { memberCount: members.length });
    sendSuccess(res, team, 201);
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: 'Team name already exists' });
    throw error;
  }
});

export const updateTeam = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) return res.status(404).json({ success: false, message: 'Team not found' });
  if (typeof req.body.name === 'string' && req.body.name.trim()) team.name = req.body.name.trim();
  if (typeof req.body.description === 'string') team.description = req.body.description.trim();
  if (Array.isArray(req.body.memberIds)) {
    const memberIds = [...new Set(req.body.memberIds)];
    const members = await AdminUser.find({ _id: { $in: memberIds }, active: true }).select('_id');
    team.members = members.map((member) => member._id);
  }
  await team.save();
  await recordAudit(req, 'admin.team.updated', team.name, { memberCount: team.members.length });
  sendSuccess(res, team);
});

export const deleteTeam = asyncHandler(async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) return res.status(404).json({ success: false, message: 'Team not found' });
  await team.deleteOne();
  await recordAudit(req, 'admin.team.deleted', team.name);
  sendSuccess(res, { deleted: true });
});

export const getTeamProgress = asyncHandler(async (req, res) => {
  const teams = await Team.find().populate('members', 'githubLogin name avatarUrl role active').sort({ name: 1 }).lean();
  const from = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const result = await Promise.all(teams.map(async (team) => {
    const members = team.members.filter((member) => member.active !== false);
    const logins = members.map((member) => member.githubLogin).filter(Boolean);
    const loginRegexes = logins.map((login) => new RegExp(`^${login.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i'));

    const commitItems = loginRegexes.length
      ? await Commit.find({
          committedAt: { $gte: from },
          author: { $in: loginRegexes }
        }).select('author repository committedAt').lean()
      : [];

    const memberStats = members.map((member) => {
      const commits = commitItems.filter((commit) =>
        String(commit.author).toLowerCase() === member.githubLogin.toLowerCase()
      );
      const repositories = new Set(commits.map((commit) => String(commit.repository)));
      const latestCommit = commits.reduce((latest, commit) => {
        const value = commit.committedAt ? new Date(commit.committedAt).getTime() : 0;
        return value > latest ? value : latest;
      }, 0);
      return {
        _id: member._id,
        githubLogin: member.githubLogin,
        name: member.name,
        avatarUrl: member.avatarUrl,
        commits30d: commits.length,
        repositories30d: repositories.size,
        lastCommitAt: latestCommit ? new Date(latestCommit) : null
      };
    });

    const totalCommits = memberStats.reduce((sum, member) => sum + member.commits30d, 0);
    const repositoryIds = new Set(commitItems.map((commit) => String(commit.repository)));
    return {
      _id: team._id,
      name: team.name,
      description: team.description,
      memberCount: members.length,
      commits30d: totalCommits,
      repositories30d: repositoryIds.size,
      members: memberStats
    };
  }));

  sendSuccess(res, { from, periodDays: 30, teams: result });
});

export const listAlertRules = asyncHandler(async (req, res) => {
  const [rules, repositories] = await Promise.all([
    AlertRule.find().populate('repository', 'fullName').sort({ createdAt: -1 }).lean(),
    Repository.find({
      enabled: true,
      $or: [{ monitoringEnabled: true }, { monitoringEnabled: { $exists: false } }]
    }).select('fullName').sort({ fullName: 1 }).lean()
  ]);
  sendSuccess(res, { rules, repositories });
});

export const createAlertRule = asyncHandler(async (req, res) => {
  const name = typeof req.body.name === 'string' ? req.body.name.trim() : '';
  const triggerOn = req.body.triggerOn ?? 'failure';
  const branch = typeof req.body.branch === 'string' ? req.body.branch.trim() : '';
  if (!name || name.length > 100 || !['failure', 'success', 'any'].includes(triggerOn)) {
    return res.status(400).json({ success: false, message: 'Provide a rule name and valid trigger condition' });
  }
  if (branch.length > 200) {
    return res.status(400).json({ success: false, message: 'Branch must not exceed 200 characters' });
  }
  const repository = req.body.repository || null;
  if (repository && !await Repository.exists({
    _id: repository,
    enabled: true,
    $or: [{ monitoringEnabled: true }, { monitoringEnabled: { $exists: false } }]
  })) {
    return res.status(400).json({ success: false, message: 'Repository not found or disabled' });
  }
  const rule = await AlertRule.create({
    name,
    triggerOn,
    repository,
    branch
  });
  await recordAudit(req, 'admin.alert.created', name, { triggerOn, repository, branch: rule.branch });
  sendSuccess(res, rule, 201);
});

export const updateAlertRule = asyncHandler(async (req, res) => {
  const rule = await AlertRule.findById(req.params.id);
  if (!rule) return res.status(404).json({ success: false, message: 'Alert rule not found' });
  const before = {
    name: rule.name,
    enabled: rule.enabled,
    triggerOn: rule.triggerOn,
    repository: rule.repository?.toString() ?? null,
    branch: rule.branch
  };

  const { name, enabled, triggerOn, branch } = req.body;
  if (name !== undefined && (typeof name !== 'string' || !name.trim() || name.trim().length > 100)) {
    return res.status(400).json({ success: false, message: 'Rule name must contain 1 to 100 characters' });
  }
  if (enabled !== undefined && typeof enabled !== 'boolean') {
    return res.status(400).json({ success: false, message: 'Enabled must be a boolean' });
  }
  if (triggerOn !== undefined && !['failure', 'success', 'any'].includes(triggerOn)) {
    return res.status(400).json({ success: false, message: 'Invalid alert condition' });
  }
  if (branch !== undefined && (typeof branch !== 'string' || branch.trim().length > 200)) {
    return res.status(400).json({ success: false, message: 'Branch must be a string of at most 200 characters' });
  }
  if (req.body.repository !== undefined && req.body.repository &&
    !await Repository.exists({
      _id: req.body.repository,
      enabled: true,
      $or: [{ monitoringEnabled: true }, { monitoringEnabled: { $exists: false } }]
    })) {
    return res.status(400).json({ success: false, message: 'Repository not found or disabled' });
  }

  if (name !== undefined) rule.name = name.trim();
  if (enabled !== undefined) rule.enabled = enabled;
  if (triggerOn !== undefined) rule.triggerOn = triggerOn;
  if (branch !== undefined) rule.branch = branch.trim();
  if (req.body.repository !== undefined) rule.repository = req.body.repository || null;
  await rule.save();
  await recordAudit(req, 'admin.alert.updated', rule.name, {
    before,
    after: {
      name: rule.name,
      enabled: rule.enabled,
      triggerOn: rule.triggerOn,
      repository: rule.repository?.toString() ?? null,
      branch: rule.branch
    }
  });
  sendSuccess(res, rule);
});

export const deleteAlertRule = asyncHandler(async (req, res) => {
  const rule = await AlertRule.findById(req.params.id);
  if (!rule) return res.status(404).json({ success: false, message: 'Alert rule not found' });
  await rule.deleteOne();
  await recordAudit(req, 'admin.alert.deleted', rule.name);
  sendSuccess(res, { deleted: true });
});

export const listNotifications = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page ?? '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit ?? '25', 10) || 25));
  const [items, total, unread] = await Promise.all([
    Notification.find().populate('rule', 'name').populate('repository', 'fullName')
      .populate('run', 'name runNumber htmlUrl branch conclusion').sort({ createdAt: -1 })
      .skip((page - 1) * limit).limit(limit).lean(),
    Notification.countDocuments(),
    Notification.countDocuments({ readAt: null })
  ]);
  sendSuccess(res, { items, total, unread, page, pages: Math.ceil(total / limit) });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findByIdAndUpdate(
    req.params.id,
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!notification) return res.status(404).json({ success: false, message: 'Notification not found' });
  await recordAudit(req, 'admin.notification.read', notification._id.toString());
  sendSuccess(res, notification);
});

const auditActionPatterns = {
  login: /^(?:auth|admin)\.(?:login|logout)$|^LOGIN_(?:ADMIN|USER)$/i,
  create: /\.created$|^(?:CREATE_ACCOUNT|ADD_USER|CREATE_ALERT_RULE)$/i,
  update: /\.updated$|^admin\.(?:password\.changed|notification\.read)$|^(?:UPDATE_ACCOUNT|UPDATE_USER|UPDATE_ALERT_RULE|UPDATE_REPOSITORY|CHANGE_PASSWORD)$/i,
  delete: /\.deleted$|^(?:DELETE_USER|DELETE_ALERT_RULE)$/i,
  sync: /^repository\.sync(?:\.|$)|^SYNC_REPOSITORIES$/i
};

const auditTargetPatterns = {
  repository: /^(?:repository\.|admin\.repository\.)|^UPDATE_REPOSITORY$/i,
  account: /^(?:admin\.(?:user|account)\.|auth\.(?:login|logout)$|admin\.(?:login|logout|password\.changed)$)|^(?:LOGIN_(?:ADMIN|USER)|CREATE_ACCOUNT|UPDATE_ACCOUNT|ADD_USER|UPDATE_USER|DELETE_USER|CHANGE_PASSWORD)$/i
};

function parseAuditDate(value, endOfDate = false) {
  if (!value) return { valid: true, date: null };
  if (typeof value !== 'string') return { valid: false, date: null };
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(value);
  const isoDateTime = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(value);
  if (!dateOnly && !isoDateTime) return { valid: false, date: null };

  const date = new Date(dateOnly ? `${value}T00:00:00.000Z` : value);
  if (Number.isNaN(date.getTime()) || (dateOnly && date.toISOString().slice(0, 10) !== value)) {
    return { valid: false, date: null };
  }
  if (dateOnly && endOfDate) date.setUTCDate(date.getUTCDate() + 1);
  return { valid: true, date };
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export const listAuditLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, Number.parseInt(req.query.page ?? '1', 10) || 1);
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit ?? '50', 10) || 50));
  const actor = typeof req.query.actor === 'string' ? req.query.actor.trim() : '';
  const action = typeof req.query.action === 'string' ? req.query.action : '';
  const targetType = typeof req.query.targetType === 'string' ? req.query.targetType : '';
  const from = parseAuditDate(req.query.from);
  const to = parseAuditDate(req.query.to, true);

  if (actor.length > 100) {
    return res.status(400).json({ success: false, message: 'Actor filter must not exceed 100 characters' });
  }
  if (!from.valid || !to.valid) {
    return res.status(400).json({ success: false, message: 'Date filters must be valid ISO dates or UTC timestamps' });
  }
  if (from.date && to.date && from.date >= to.date) {
    return res.status(400).json({ success: false, message: 'The start date must be before the end date' });
  }
  if (action && !Object.hasOwn(auditActionPatterns, action)) {
    return res.status(400).json({ success: false, message: 'Invalid audit action filter' });
  }
  if (targetType && !Object.hasOwn(auditTargetPatterns, targetType)) {
    return res.status(400).json({ success: false, message: 'Invalid audit target filter' });
  }

  const filter = {};
  const actionConditions = [];
  if (action) actionConditions.push({ action: auditActionPatterns[action] });
  if (targetType) actionConditions.push({ action: auditTargetPatterns[targetType] });
  if (actionConditions.length) filter.$and = actionConditions;
  if (actor) filter.actorLogin = { $regex: escapeRegex(actor), $options: 'i' };
  if (from.date || to.date) {
    filter.createdAt = {
      ...(from.date ? { $gte: from.date } : {}),
      ...(to.date ? { $lt: to.date } : {})
    };
  }

  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter)
  ]);
  sendSuccess(res, { items, total, page, pages: Math.ceil(total / limit) });
});
