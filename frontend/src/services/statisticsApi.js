
import { request } from './api.js';

const baseUrl = (
  import.meta.env.VITE_API_URL ?? 'http://localhost:4000/api'
).replace(/\/$/, '');

// Lấy thống kê tất cả repository hoặc một repository
export const getStatistics = (repository = '') => {
  const params = new URLSearchParams();

  if (repository) {
    params.set('repository', repository);
  }

  const query = params.toString();

  return request(
    `/statistics${query ? `?${query}` : ''}`
  );
};

export const getRadarStatistics = (filters = {}) => {
  const params = new URLSearchParams();
  if (filters.repoId) params.set('repoId', filters.repoId);
  if (filters.workflowIds) params.set('workflowIds', filters.workflowIds);
  if (filters.branch) params.set('branch', filters.branch);
  if (filters.from) params.set('from', filters.from);
  if (filters.to) params.set('to', filters.to);
  const query = params.toString();
  return request(`/statistics/radar${query ? `?${query}` : ''}`);
};

export const downloadStatisticsReport = async (
  repository = '',
  format = 'csv'
) => {
  const params = new URLSearchParams({ format });

  if (repository) {
    params.set('repository', repository);
  }

  const headers = {};

  if (import.meta.env.VITE_API_KEY) {
    headers.Authorization = `Bearer ${import.meta.env.VITE_API_KEY}`;
  }

  const response = await fetch(
    `${baseUrl}/statistics/export?${params.toString()}`,
    {
      method: 'GET',
      credentials: 'include',
      cache: 'no-store',
      headers
    }
  );

  if (!response.ok) {
    const message = await response.text();
    throw new Error(message || `Lỗi xuất báo cáo (${response.status})`);
  }

  const blob = await response.blob();
  const objectUrl = URL.createObjectURL(blob);

  const anchor = document.createElement('a');
  anchor.href = objectUrl;
  anchor.download =
    `bao-cao-thong-ke-${Date.now()}.${format === 'pdf' ? 'pdf' : 'csv'}`;

  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();

  URL.revokeObjectURL(objectUrl);
};
