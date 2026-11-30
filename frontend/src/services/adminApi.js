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
  return request('/admin-auth/change-password', {
    method: 'POST',
    body: JSON.stringify(data)
  });
};

// ==============================
// ADMIN OVERVIEW
// ==============================

export const getAdminOverview = async () => {
  return request('/admin/overview');
};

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

export const syncAllAdminRepositories = async () => {
  return request('/admin/sync-all', {
    method: 'POST'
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

// ==============================
// ACTIVITY LOG
// ==============================

export const getActivityLog = async (params = {}) => {
  const query = new URLSearchParams(params).toString();
  return request(`/admin/activity${query ? `?${query}` : ''}`);
};

export const getActivityLogs = getActivityLog;
