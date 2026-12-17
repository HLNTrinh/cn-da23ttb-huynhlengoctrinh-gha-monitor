
import { Router } from 'express';
import adminMiddleware from '../middlewares/adminMiddleware.js';
import { changeAdminPassword } from '../controllers/adminAuthController.js';
import { getAdminSystemStatus } from '../controllers/adminSystemController.js';

import {
  getAdminOverview,
  getAdminLoginsByDay,
  getAdminUsersByRole,
  getAdminAlertsByDay,
  getAdminSyncStatus,
  getAdminHealthRadar,
  getAdminRecentActivity,
  syncAllRepositories,
  listManagedRepositories,
  updateManagedRepository,
  listAdminUsers,
  createAdminUser,
  updateAdminUser,
  deleteAdminUser,
  listTeams,
  createTeam,
  updateTeam,
  deleteTeam,
  getTeamProgress,
  listAlertRules,
  createAlertRule,
  updateAlertRule,
  deleteAlertRule,
  listNotifications,
  markNotificationRead,
  listAuditLogs
} from '../controllers/adminController.js';

// Khởi tạo router
const router = Router();

// Middleware bảo vệ API Admin
router.use(adminMiddleware);


// Tổng quan
router.get('/overview', getAdminOverview);
router.get('/system/status', getAdminSystemStatus);
router.post('/account/change-password', changeAdminPassword);
router.get('/logins-by-day', getAdminLoginsByDay);
router.get('/users-by-role', getAdminUsersByRole);
router.get('/alerts-by-day', getAdminAlertsByDay);
router.get('/sync-status', getAdminSyncStatus);
router.get('/health-radar', getAdminHealthRadar);
router.get('/recent-activity', getAdminRecentActivity);
router.post('/sync-all', syncAllRepositories);

// Quản lý team
router.get('/teams', listTeams);
router.post('/teams', createTeam);
router.patch('/teams/:id', updateTeam);
router.delete('/teams/:id', deleteTeam);
router.get('/team-progress', getTeamProgress);

// Quản lý tài khoản GitHub
router.get('/users', listAdminUsers);
router.post('/users', createAdminUser);
router.patch('/users/:id', updateAdminUser);
router.delete('/users/:id', deleteAdminUser);

// Quản lý repository
router.get('/repositories', listManagedRepositories);
router.patch('/repositories/:id', updateManagedRepository);

// Quản lý cảnh báo
router.get('/alerts/rules', listAlertRules);
router.post('/alerts/rules', createAlertRule);
router.patch('/alerts/rules/:id', updateAlertRule);
router.delete('/alerts/rules/:id', deleteAlertRule);

router.get('/alerts/history', listNotifications);
router.post('/alerts/history/:id/read', markNotificationRead);

// Nhật ký hoạt động
router.get('/activity', listAuditLogs);

export default router;
