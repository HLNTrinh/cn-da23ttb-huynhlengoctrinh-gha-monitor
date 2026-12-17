import { request } from './api.js';

// ==============================
// ADMIN AUTHENTICATION
// ==============================

export const loginAdmin = async (credentials) => {
  return request('/admin-auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials)
  });
};

export const getAdminSession = async () => {
  return request('/admin-auth/me');
};

export const logoutAdmin = async () => {
  return request('/admin-auth/logout', {
    method: 'POST'
  });
};

export const changeAdminPassword = async (data) => {
  return request('/admin/account/change-password', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const getAdminSystemStatus = async () =>
  request('/admin/system/status');

// ==============================
// ADMIN OVERVIEW
// ==============================

export const getAdminOverview = async () => {
  return request('/admin/overview');
};

export const getAdminLoginsByDay = async (days = 30) =>
  request(`/admin/logins-by-day?days=${days}`);

export const getAdminUsersByRole = async () =>
  request('/admin/users-by-role');

export const getAdminAlertsByDay = async (days = 30) =>
  request(`/admin/alerts-by-day?days=${days}`);

export const getAdminSyncStatus = async () =>
  request('/admin/sync-status');

export const getAdminHealthRadar = async () =>
  request('/admin/health-radar');

export const getAdminRecentActivity = async (limit = 8) =>
  request(`/admin/recent-activity?limit=${limit}`);

// ==============================
// ADMIN ACCOUNTS
// ==============================

export const getAdminAccounts = async () => {
  return request('/admin/accounts');
};

export const addAdminAccount = async (data) => {
  return request('/admin/accounts', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const updateAdminAccount = async (id, data) => {
  return request(`/admin/accounts/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  });
};

export const deleteAdminAccount = async (id) => {
  return request(`/admin/accounts/${id}`, {
    method: 'DELETE'
  });
};

// ==============================
// GITHUB USERS
// ==============================

export const getAdminUsers = async () => {
  return request('/admin/users');
};

export const addAdminUser = async (data) => {
  return request('/admin/users', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const updateAdminUser = async (id, data) => {
  return request(`/admin/users/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  });
};

export const deleteAdminUser = async (id) => {
  return request(`/admin/users/${id}`, {
    method: 'DELETE'
  });
};

// ==============================
// TEAMS
// ==============================

export const getTeams = async () =>
  request('/admin/teams');

export const getTeamProgress = async () =>
  request('/admin/team-progress');

export const addTeam = async (data) =>
  request('/admin/teams', {
    method: 'POST',
    body: JSON.stringify(data)
  });

export const updateTeam = async (id, data) =>
  request(`/admin/teams/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  });

export const deleteTeam = async (id) =>
  request(`/admin/teams/${id}`, {
    method: 'DELETE'
  });

// ==============================
// REPOSITORIES
// ==============================

export const getManagedRepositories = async () => {
  return request('/admin/repositories');
};

export const setRepositoryMonitoring = async (id, enabled) => {
  return request(`/admin/repositories/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ monitoringEnabled: enabled })
  });
};

// ==============================
// ALERT RULES
// ==============================

export const getAlertRules = async () => {
  return request('/admin/alerts/rules');
};

export const addAlertRule = async (data) => {
  return request('/admin/alerts/rules', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

export const updateAlertRule = async (id, data) => {
  return request(`/admin/alerts/rules/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(data)
  });
};

export const deleteAlertRule = async (id) => {
  return request(`/admin/alerts/rules/${id}`, {
    method: 'DELETE'
  });
};

// ==============================
// NOTIFICATIONS
// ==============================

export const getAlertHistory = async (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/admin/alerts/history${query ? `?${query}` : ''}`);
};

export const markAlertRead = async (id) => {
  return request(`/admin/alerts/history/${id}/read`, {
    method: 'POST'
  });
};

export const markNotificationRead = markAlertRead;

export const getNotifications = async (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/notifications${query ? `?${query}` : ''}`);
};

export const markNotificationAsRead = async (id) => {
  return request(`/notifications/${id}/read`, {
    method: 'POST'
  });
};

// ==============================
// ACTIVITY LOG
// ==============================

export const getActivityLog = async (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/admin/activity${query ? `?${query}` : ''}`);
};

export const getActivityLogs = getActivityLog;
