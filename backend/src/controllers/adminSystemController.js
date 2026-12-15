import mongoose from 'mongoose';
import { getOctokit } from '../config/github.js';
import Repository from '../models/Repository.js';
import logger from '../utils/logger.js';
import { asyncHandler, sendSuccess } from '../utils/response.js';

function systemComponent(id, label, status, detail, checkedAt, occurredAt) {
  return { id, label, status, detail, checkedAt, ...(occurredAt ? { occurredAt } : {}) };
}

export const getAdminSystemStatus = asyncHandler(async (req, res) => {
  const components = [];
  const apiCheckedAt = new Date().toISOString();
  components.push(systemComponent('api', 'API', 'ok', 'Đang phản hồi', apiCheckedAt));

  const databaseReady = mongoose.connection.readyState === 1;
  let databaseStatus = databaseReady ? 'ok' : mongoose.connection.readyState === 0 ? 'warning' : 'unknown';
  let databaseDetail = databaseReady ? 'Đã kết nối' : 'Không thể kết nối cơ sở dữ liệu';
  let lastSyncedAt = null;
  const databaseCheckedAt = new Date().toISOString();

  if (databaseReady) {
    try {
      const latestRepository = await Repository.findOne({ lastSyncedAt: { $ne: null } })
        .sort({ lastSyncedAt: -1 })
        .select('lastSyncedAt')
        .lean();
      lastSyncedAt = latestRepository?.lastSyncedAt?.toISOString() ?? null;
    } catch (error) {
      databaseStatus = 'warning';
      databaseDetail = 'Không thể đọc dữ liệu cơ sở dữ liệu';
      logger.warn('Admin system status could not query MongoDB');
    }
  }

  components.push(systemComponent(
    'database',
    'Cơ sở dữ liệu',
    databaseStatus,
    databaseDetail,
    databaseCheckedAt
  ));

  const githubCheckedAt = new Date().toISOString();
  let githubStatus = 'unknown';
  let githubDetail = 'Chưa cấu hình kết nối GitHub';
  if (process.env.GITHUB_TOKEN?.trim()) {
    try {
      await getOctokit().request('GET /rate_limit', { request: { timeout: 5000 } });
      githubStatus = 'ok';
      githubDetail = 'Đã kết nối';
    } catch (error) {
      githubStatus = 'warning';
      githubDetail = 'Không thể kết nối GitHub';
      logger.warn(`Admin system GitHub check failed (${error.status ?? 'network error'})`);
    }
  }
  components.push(systemComponent(
    'github',
    'Kết nối GitHub',
    githubStatus,
    githubDetail,
    githubCheckedAt
  ));

  const syncCheckedAt = new Date().toISOString();
  const syncStatus = lastSyncedAt ? 'ok' : 'unknown';
  components.push(systemComponent(
    'last-sync',
    'Lần đồng bộ gần nhất',
    syncStatus,
    lastSyncedAt ? 'Đã ghi nhận lần đồng bộ' : 'Chưa có dữ liệu đồng bộ',
    syncCheckedAt,
    lastSyncedAt
  ));

  return sendSuccess(res, { components });
});
