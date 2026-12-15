
import { useEffect, useMemo, useState } from 'react';
import { ErrorState, Loading } from '../components/PageState.jsx';
import WorkflowTable from '../components/WorkflowTable.jsx';
import RadarHealthChart from '../components/RadarHealthChart.jsx';
import { getRepositories } from '../services/repositoryApi.js';
import {
  downloadStatisticsReport,
  getStatistics,
  getRadarStatistics
} from '../services/statisticsApi.js';
import { getRuns, getWorkflows } from '../services/workflowApi.js';

function formatDuration(milliseconds) {
  if (milliseconds == null) return '0 phút';

  const minutes = Math.floor(milliseconds / 60000);
  const seconds = Math.round((milliseconds % 60000) / 1000);

  if (minutes === 0) return `${seconds} giây`;
  return `${minutes} phút ${seconds} giây`;
}

function SparkLineChart({ points = [], color = '#2563eb' }) {
  const values = points.map((item) => Number(item) || 0);
  const max = Math.max(1, ...values);
  const width = 320;
  const height = 120;
  const padding = 12;

  const coordinates = values.map((value, index) => ({
    x: padding + (index / Math.max(1, values.length - 1)) * (width - padding * 2),
    y: height - padding - (value / max) * (height - padding * 2)
  }));

  const path = coordinates
    .map((point, index) =>
      `${index === 0 ? 'M' : 'L'} ${point.x},${point.y}`
    )
    .join(' ');

  return (
    <div className="stats-chart-col">
      {values.length > 0 ? (
        <svg
          width="100%"
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          preserveAspectRatio="none"
        >
          {[0, 1, 2].map((line) => {
            const y = padding + (line / 2) * (height - padding * 2);
            return (
              <line
                key={line}
                x1="0"
                y1={y}
                x2={width}
                y2={y}
                stroke="#f1f5f9"
              />
            );
          })}

          {path && (
            <path
              d={path}
              fill="none"
              stroke={color}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          )}

          {coordinates.map((point, index) => (
            <circle
              key={index}
              cx={point.x}
              cy={point.y}
              r="4"
              fill={color}
              stroke="#fff"
              strokeWidth="2"
            >
              <title>{values[index]} lượt chạy</title>
            </circle>
          ))}
        </svg>
      ) : (
        <div className="empty-state">Chưa có dữ liệu biểu đồ.</div>
      )}
      <div className="chart-x-labels">
        <span className="chart-axis-text">90 ngày trước</span>
        <span className="chart-axis-text">Hiện tại</span>
      </div>
    </div>
  );
}

function DonutChart({ rate = 0, successful = 0, failed = 0 }) {
  const radius = 54;
  const circumference = 2 * Math.PI * radius;
  const safeRate = Math.min(100, Math.max(0, rate));
  const offset = circumference - (safeRate / 100) * circumference;

  return (
    <div className="donut-wrap">
      <svg
        width="144"
        height="144"
        viewBox="0 0 144 144"
        style={{ transform: 'rotate(-90deg)', flexShrink: 0 }}
      >
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="#edf2f7"
          strokeWidth="16"
        />
        <circle
          cx="72"
          cy="72"
          r={radius}
          fill="none"
          stroke="#10b981"
          strokeWidth="16"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
        <text
          x="72"
          y="72"
          textAnchor="middle"
          dominantBaseline="central"
          style={{
            transform: 'rotate(90deg)',
            transformOrigin: '72px 72px',
            fontSize: '22px',
            fontWeight: '700',
            fill: '#0f172a'
          }}
        >
          {safeRate}%
        </text>
      </svg>

      <ul className="donut-legend">
        <li className="donut-legend-item">
          <span
            className="donut-legend-dot"
            style={{ background: '#10b981' }}
          />
          <span>Thành công</span>
          <strong className="donut-legend-val">{successful}</strong>
        </li>
        <li className="donut-legend-item">
          <span
            className="donut-legend-dot"
            style={{ background: '#e2e8f0' }}
          />
          <span>Thất bại</span>
          <strong className="donut-legend-val">{failed}</strong>
        </li>
      </ul>
    </div>
  );
}

export default function Statistics() {
  const [repositories, setRepositories] = useState([]);
  const [selectedRepository, setSelectedRepository] = useState('');
  const [stats, setStats] = useState(null);
  const [workflows, setWorkflows] = useState([]);
  const [selectedWorkflows, setSelectedWorkflows] = useState([]);
  const [selectedBranch, setSelectedBranch] = useState('');
  const [radarRange, setRadarRange] = useState('30');
  const [radarData, setRadarData] = useState({ axes: [], series: [] });
  const [loadingRadar, setLoadingRadar] = useState(true);

  const [loadingRepositories, setLoadingRepositories] = useState(true);
  const [loadingStats, setLoadingStats] = useState(true);
  const [error, setError] = useState('');

  const [activeCategory, setActiveCategory] = useState('runs');
  const [runsList, setRunsList] = useState([]);
  const [runsLoading, setRunsLoading] = useState(false);
  const [exporting, setExporting] = useState('');

  // Lấy tất cả repository đã được lưu trong hệ thống
  useEffect(() => {
    let active = true;

    async function loadRepositories() {
      try {
        const result = await getRepositories();

        if (active) {
          setRepositories(Array.isArray(result) ? result : []);
        }
      } catch (cause) {
        if (active) setError(cause.message);
      } finally {
        if (active) setLoadingRepositories(false);
      }
    }

    loadRepositories();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    getWorkflows(selectedRepository)
      .then((items) => {
        if (active) {
          setWorkflows(Array.isArray(items) ? items : []);
          setSelectedWorkflows([]);
        }
      })
      .catch(() => {
        if (active) setWorkflows([]);
      });
    return () => {
      active = false;
    };
  }, [selectedRepository]);

  useEffect(() => {
    let active = true;
    async function loadRadar() {
      setLoadingRadar(true);
      try {
        const now = new Date();
        const from = new Date(now.getTime() - Number(radarRange) * 24 * 60 * 60 * 1000);
        const result = await getRadarStatistics({
          repoId: selectedRepository,
          workflowIds: selectedWorkflows.join(','),
          branch: selectedBranch,
          from: from.toISOString(),
          to: now.toISOString()
        });
        if (active) setRadarData(result);
      } catch (cause) {
        if (active) setRadarData({ axes: [], series: [], error: cause.message });
      } finally {
        if (active) setLoadingRadar(false);
      }
    }
    loadRadar();
    return () => {
      active = false;
    };
  }, [selectedRepository, selectedWorkflows, selectedBranch, radarRange]);

  // Lấy thống kê tổng hợp hoặc theo repository được chọn
  useEffect(() => {
    let active = true;

    async function loadStatistics() {
      setLoadingStats(true);
      setError('');

      try {
        const result = await getStatistics(selectedRepository);

        if (active) {
          setStats(result);
        }
      } catch (cause) {
        if (active) {
          setStats(null);
          setError(cause.message);
        }
      } finally {
        if (active) setLoadingStats(false);
      }
    }

    loadStatistics();

    return () => {
      active = false;
    };
  }, [selectedRepository]);

  // Lấy danh sách lượt chạy theo repository và loại đang xem
  useEffect(() => {
    let active = true;

    async function loadRuns() {
      setRunsLoading(true);

      try {
        const selectedRepo = repositories.find(
          (repo) => repo.fullName === selectedRepository
        );

        const params = new URLSearchParams();
        params.set('limit', '25');

        if (selectedRepo) {
          params.set('repository', selectedRepo._id);
        }

        if (activeCategory === 'success') {
          params.set('conclusion', 'success');
        }

        if (activeCategory === 'failed') {
          params.set('conclusion', 'failure');
        }

        const result = await getRuns(params.toString());

        if (active) {
          let items = result?.items ?? [];

          if (activeCategory === 'duration') {
            items = [...items].sort((a, b) => {
              const durationA =
                a.startedAt && a.completedAt
                  ? new Date(a.completedAt) - new Date(a.startedAt)
                  : 0;

              const durationB =
                b.startedAt && b.completedAt
                  ? new Date(b.completedAt) - new Date(b.startedAt)
                  : 0;

              return durationB - durationA;
            });
          }

          setRunsList(items);
        }
      } catch {
        if (active) setRunsList([]);
      } finally {
        if (active) setRunsLoading(false);
      }
    }

    loadRuns();

    return () => {
      active = false;
    };
  }, [activeCategory, selectedRepository, repositories]);

  const handleExport = async (format) => {
    try {
      setExporting(format);
      await downloadStatisticsReport(selectedRepository, format);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setExporting('');
    }
  };

  const dailyPoints = useMemo(
    () => (stats?.daily ?? []).slice(-90).map((day) => day.total),
    [stats]
  );

  if (loadingRepositories && loadingStats) return <Loading />;
  if (error && !stats) return <ErrorState message={error} />;

  const total = stats?.total ?? 0;
  const successful = stats?.successful ?? 0;
  const failed = stats?.failed ?? 0;
  const inProgress = stats?.inProgress ?? 0;
  const successRate = stats?.successRate ?? 0;
  const averageDuration = stats?.averageDurationMs ?? null;
  const categoryConfigs = {
    runs: {
      title: 'Danh sách: Các lượt chạy quy trình',
      badge: `${total} lượt chạy`,
      desc: 'Các lượt chạy mới nhất trong phạm vi repository đã chọn.',
      tag: 'blue'
    },
    success: {
      title: 'Danh sách: Các lượt chạy thành công',
      badge: `${successful} thành công`,
      desc: 'Các lượt chạy có kết quả thành công.',
      tag: 'green'
    },
    failed: {
      title: 'Danh sách: Các lượt chạy thất bại',
      badge: `${failed} thất bại`,
      desc: 'Các lượt chạy cần kiểm tra và xử lý.',
      tag: 'red'
    },
    duration: {
      title: 'Danh sách: Thời lượng thực thi quy trình',
      badge: formatDuration(averageDuration),
      desc: 'Các lượt chạy được sắp xếp theo thời lượng từ dài đến ngắn.',
      tag: 'purple'
    }
  };

  const currentConfig = categoryConfigs[activeCategory];

  return (
    <div className="stats-dashboard">
      <section className="stats-header">
        <div className="stats-title-group">
          <div className="stats-main-icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
              <rect x="3" y="12" width="4" height="8" rx="1.5" fill="#6366f1" />
              <rect x="10" y="7" width="4" height="13" rx="1.5" fill="#6366f1" />
              <rect x="17" y="3" width="4" height="17" rx="1.5" fill="#6366f1" />
            </svg>
          </div>
          <h2>Thống kê theo kho lưu trữ</h2>
        </div>

        <div className="stats-repo-select-wrap">
          <select
            className="stats-repo-select"
            aria-label="Lọc thống kê theo repository"
            value={selectedRepository}
            onChange={(event) => setSelectedRepository(event.target.value)}
          >
            <option value="">Tất cả kho lưu trữ</option>
            {repositories.map((repo) => (
              <option key={repo._id} value={repo.fullName}>
                {repo.fullName}
              </option>
            ))}
          </select>
          <span className="stats-select-arrow" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </div>
      </section>

      <section className="radar-filter-panel" aria-label="Bộ lọc sức khỏe quy trình">
        <label>
          Nhánh
          <select value={selectedBranch} onChange={(event) => setSelectedBranch(event.target.value)}>
            <option value="">Tất cả nhánh</option>
            <option value="main">main</option>
          </select>
        </label>
        <label>
          Khoảng thời gian
          <select value={radarRange} onChange={(event) => setRadarRange(event.target.value)}>
            <option value="7">7 ngày</option>
            <option value="30">30 ngày</option>
            <option value="90">90 ngày</option>
          </select>
        </label>
        {workflows.length > 0 && (
          <div className="radar-workflow-filter">
            <span>Workflow tối đa 4</span>
            <div>
              {workflows.slice(0, 12).map((workflow) => {
                const workflowId = workflow._id;
                const selected = selectedWorkflows.includes(workflowId);
                return (
                  <button
                    type="button"
                    key={workflowId}
                    className={selected ? 'selected' : ''}
                    onClick={() => setSelectedWorkflows((current) => {
                      if (current.includes(workflowId)) return current.filter((id) => id !== workflowId);
                      if (current.length >= 4) return current;
                      return [...current, workflowId];
                    })}
                  >
                    {workflow.name}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      <RadarHealthChart
        axes={radarData.axes}
        series={radarData.series}
        loading={loadingRadar}
        title="So sánh quy trình"
        description=""
      />

      {loadingStats ? (
        <Loading />
      ) : (
        <>
          <section className="stats-grid-2x2">
            <div
              className={`stats-card-modern tone-blue clickable-card ${activeCategory === 'runs' ? 'active-selected' : ''}`}
              onClick={() => setActiveCategory('runs')}
              role="button"
              tabIndex={0}
            >
              <div className="stats-card-head">
                <div className="stats-card-badge badge-blue">▶</div>
                <h3>Lượt chạy quy trình</h3>
                {activeCategory === 'runs' && <span className="active-pill-badge blue">Đang xem</span>}
              </div>
              <div className="stats-card-body">
                <div className="stats-metric-col">
                  <span className="stats-big-number">{total}</span>
                  <div className="stats-trend">
                    <span className="stats-trend-label">Trong 90 ngày gần nhất</span>
                  </div>
                </div>
                <SparkLineChart points={dailyPoints} color="#2563eb" />
              </div>
            </div>

            <div
              className={`stats-card-modern tone-green clickable-card ${activeCategory === 'success' ? 'active-selected' : ''}`}
              onClick={() => setActiveCategory('success')}
              role="button"
              tabIndex={0}
            >
              <div className="stats-card-head">
                <div className="stats-card-badge badge-green">✓</div>
                <h3>Tỷ lệ thành công</h3>
                {activeCategory === 'success' && <span className="active-pill-badge green">Đang xem</span>}
              </div>
              <div className="stats-card-body">
                <div className="stats-metric-col">
                  <span className="stats-big-number">{successRate}%</span>
                  <div className="stats-trend">
                    <span className="stats-trend-label">{successful} lượt thành công</span>
                  </div>
                </div>
                <DonutChart
                  rate={successRate}
                  successful={successful}
                  failed={failed}
                />
              </div>
            </div>

            <div
              className={`stats-card-modern tone-red clickable-card ${activeCategory === 'failed' ? 'active-selected' : ''}`}
              onClick={() => setActiveCategory('failed')}
              role="button"
              tabIndex={0}
            >
              <div className="stats-card-head">
                <div className="stats-card-badge badge-red">×</div>
                <h3>Lượt chạy thất bại</h3>
                {activeCategory === 'failed' && <span className="active-pill-badge red">Đang xem</span>}
              </div>
              <div className="stats-card-body">
                <div className="stats-metric-col">
                  <span className="stats-big-number">{failed}</span>
                  <div className="stats-trend">
                    <span className="stats-trend-label">Cần kiểm tra</span>
                  </div>
                </div>
                <div className="stats-chart-col">
                  <div className="stats-big-number" style={{ color: '#e11d48' }}>
                    {inProgress}
                  </div>
                  <span className="chart-axis-text">Đang chạy</span>
                </div>
              </div>
            </div>

            <div
              className={`stats-card-modern tone-purple clickable-card ${activeCategory === 'duration' ? 'active-selected' : ''}`}
              onClick={() => setActiveCategory('duration')}
              role="button"
              tabIndex={0}
            >
              <div className="stats-card-head">
                <div className="stats-card-badge badge-purple">◷</div>
                <h3>Thời lượng trung bình</h3>
                {activeCategory === 'duration' && <span className="active-pill-badge purple">Đang xem</span>}
              </div>
              <div className="stats-card-body">
                <div className="stats-metric-col">
                  <span className="stats-big-number">
                    {formatDuration(averageDuration)}
                  </span>
                  <div className="stats-trend">
                    <span className="stats-trend-label">Thời gian mỗi lượt chạy</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          <section className="panel stats-detail-panel">
            <div className="panel-heading">
              <div>
                <h2>{currentConfig.title}</h2>
                <p className="muted">{currentConfig.desc}</p>
              </div>

              <div className="panel-heading-actions">
                <span className={`category-tag ${currentConfig.tag}`}>
                  {currentConfig.badge}
                </span>
                <div className="button-row">
                  <button
                    type="button"
                    className="button secondary button-sm"
                    onClick={() => handleExport('csv')}
                    disabled={Boolean(exporting)}
                  >
                    {exporting === 'csv' ? 'Đang xuất...' : 'Xuất CSV'}
                  </button>
                  <button
                    type="button"
                    className="button primary button-sm"
                    onClick={() => handleExport('pdf')}
                    disabled={Boolean(exporting)}
                  >
                    {exporting === 'pdf' ? 'Đang xuất...' : 'Xuất PDF'}
                  </button>
                </div>
              </div>
            </div>

            {runsLoading ? (
              <div className="empty-state">Đang tải danh sách lượt chạy...</div>
            ) : (
              <WorkflowTable runs={runsList} />
            )}
          </section>
        </>
      )}
    </div>
  );
}
