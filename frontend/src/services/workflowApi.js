import { request } from './api.js';

export const getWorkflows = (repository) => request(`/workflows${repository ? `?repository=${encodeURIComponent(repository)}` : ''}`);
export const getWorkflow = (id) => request(`/workflows/${id}`);
export const getRuns = (params = '') => request(`/runs${params ? `?${params}` : ''}`);
export const getRun = (id) => request(`/runs/${id}`);
export const getJobs = (runId) => request(`/jobs/run/${runId}`);
export const getJob = (id) => request(`/jobs/${id}`);
export const getCommits = (page = 1, limit = 25, repository = '', extraParams = {}) => {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) });
  if (repository) params.set('repository', repository);
  Object.entries(extraParams).forEach(([key, val]) => {
    if (val !== undefined && val !== null && val !== '') {
      params.set(key, val);
    }
  });
  return request(`/commits?${params}`);
};
export const syncCommits = (repository) => request('/commits/sync', {
  method: 'POST',
  body: JSON.stringify({ repository })
});

export const getCommitAnalytics = (endpoint, filters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  const query = params.toString();
  return request(`/commits/${endpoint}${query ? `?${query}` : ''}`);
};

export const exportCommits = async (filters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') params.set(key, value);
  });
  const headers = {};
  if (import.meta.env.VITE_API_KEY) headers.Authorization = `Bearer ${import.meta.env.VITE_API_KEY}`;
  const response = await fetch(`${import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api'}/commits/export?${params}`, {
    credentials: 'include',
    headers,
    cache: 'no-store'
  });
  if (!response.ok) throw new Error(await response.text() || `Lỗi xuất CSV (${response.status})`);
  const link = document.createElement('a');
  const url = URL.createObjectURL(await response.blob());
  link.href = url;
  link.download = `lich-su-commit-${Date.now()}.csv`;
  link.click();
  URL.revokeObjectURL(url);
};
