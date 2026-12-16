import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ErrorState, Loading } from '../components/PageState.jsx';
import RunStatus from '../components/RunStatus.jsx';
import {
  CommitBarChart,
  CommitRepoChart,
  CommitLineChart,
  CommitRadarChart,
  CommitSparkline,
  CommitStackedBarChart
} from '../components/CommitCharts.jsx';
import { getCommits, getCommitAnalytics, exportCommits } from '../services/workflowApi.js';
import { getRepositories } from '../services/repositoryApi.js';

function formatExactDate(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('vi-VN', {
    hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit', year: 'numeric'
  });
}

function getRelativeTime(value) {
  if (!value) return '—';
  const minutes = Math.max(0, Math.floor((Date.now() - new Date(value).getTime()) / 60000));
  if (minutes < 1) return 'Vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

function formatDuration(seconds) {
  const value = Math.max(0, Math.round(seconds || 0));
  const minutes = Math.floor(value / 60);
  const remaining = value % 60;
  return minutes ? `${minutes} phút ${remaining} giây` : `${remaining} giây`;
}

function getRangeDates(range, customFrom, customTo) {
  const now = new Date();
  if (range === 'custom') {
    return {
      since: customFrom ? new Date(`${customFrom}T00:00:00`).toISOString() : '',
      until: customTo ? new Date(`${customTo}T23:59:59.999`).toISOString() : ''
    };
  }
  const days = { '7d': 7, '30d': 30, '90d': 90, '180d': 180 }[range];
  return days ? { since: new Date(now.getTime() - days * 86400000).toISOString(), until: now.toISOString() } : {};
}

function Trend({ value }) {
  const direction = value > 0 ? 'up' : value < 0 ? 'down' : 'neutral';
  return <span className={`commit-trend ${direction}`}>{value > 0 ? '↑' : value < 0 ? '↓' : '→'} {Math.abs(value || 0)}% so kỳ trước</span>;
}

function CommitKpi({ label, value, detail, points, trend = 0 }) {
  return (
    <article className="commit-kpi">
      <div><span>{label}</span><strong>{value}</strong><small>{detail}</small></div>
      <div className="commit-kpi-bottom"><CommitSparkline points={points} /><Trend value={trend} /></div>
    </article>
  );
}

export default function Commits() {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selectedRepository, setSelectedRepository] = useState('');
  const [timeRange, setTimeRange] = useState('30d');
  const [sortBy, setSortBy] = useState('time');
  const [sortOrder, setSortOrder] = useState('desc');
  const [searchFilter, setSearchFilter] = useState('');
  const [selectedAuthor, setSelectedAuthor] = useState('');
  const [selectedBranch, setSelectedBranch] = useState('');
  const [ciResult, setCiResult] = useState('');
  const [unlinkedOnly, setUnlinkedOnly] = useState(false);
  const [customFrom, setCustomFrom] = useState('');
  const [customTo, setCustomTo] = useState('');
  const [repositories, setRepositories] = useState([]);
  const [data, setData] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [branches, setBranches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [chartsLoading, setChartsLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshError, setRefreshError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [comparePrevious, setComparePrevious] = useState(false);
  const [selectedRadarRepos, setSelectedRadarRepos] = useState([]);
  const listRequestId = useRef(0);
  const listRequestInProgress = useRef(false);

  const dates = useMemo(() => getRangeDates(timeRange, customFrom, customTo), [timeRange, customFrom, customTo]);
  const filters = useMemo(() => ({
    repository: selectedRepository,
    since: dates.since,
    until: dates.until,
    author: selectedAuthor,
    branch: selectedBranch,
    ciResult: unlinkedOnly ? 'unlinked' : ciResult,
    unlinked: unlinkedOnly ? 'true' : '',
    search: searchFilter.trim()
  }), [selectedRepository, dates, selectedAuthor, selectedBranch, ciResult, unlinkedOnly, searchFilter]);

  useEffect(() => {
    let active = true;
    getRepositories()
      .then((items) => {
        if (active) setRepositories(Array.isArray(items) ? items : []);
      })
      .catch((cause) => {
        if (active) setError(cause.message || 'Không thể tải kho lưu trữ.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    setPage(1);
  }, [selectedRepository, timeRange, selectedAuthor, selectedBranch, ciResult, unlinkedOnly, searchFilter, customFrom, customTo, pageSize]);

  const loadList = useCallback(async (background = false) => {
    if (background && listRequestInProgress.current) return;
    const requestId = ++listRequestId.current;
    listRequestInProgress.current = true;
    if (!background) {
      setLoading(true);
      setError('');
    }
    try {
      const result = await getCommits(page, pageSize, selectedRepository, {
        ...filters,
        sort: sortOrder,
        sortBy: sortBy === 'time' ? 'committedAt' : sortBy
      });
      if (requestId !== listRequestId.current) return;
      setData(result);
      setRefreshError('');
    } catch (cause) {
      if (requestId !== listRequestId.current) return;
      const message = cause.message || 'Không thể tải lịch sử commit.';
      if (background) setRefreshError(message);
      else setError(message);
    } finally {
      if (requestId === listRequestId.current) {
        listRequestInProgress.current = false;
        if (!background) setLoading(false);
      }
    }
  }, [page, pageSize, selectedRepository, filters, sortOrder, sortBy]);

  useEffect(() => {
    loadList();
  }, [loadList]);

  useEffect(() => {
    const refreshTimer = setInterval(() => {
      loadList(true);
    }, 5000);
    return () => clearInterval(refreshTimer);
  }, [loadList]);

  useEffect(() => {
    let active = true;
    setChartsLoading(true);
    const chartDays = timeRange === '7d' ? 7 : timeRange === '30d' ? 30 : timeRange === '180d' ? 180 : 90;
    const chartFrom = timeRange === 'all'
      ? new Date(Date.now() - 89 * 86400000).toISOString()
      : dates.since || new Date(Date.now() - (timeRange === 'custom' ? 90 : chartDays) * 86400000).toISOString();
    const chartTo = dates.until || new Date().toISOString();
    const chartFilters = { ...filters, since: chartFrom, until: chartTo };
    const previousFrom = timeRange === 'all' ? '' : new Date(new Date(chartFrom).getTime() - (new Date(chartTo).getTime() - new Date(chartFrom).getTime())).toISOString();
    const previousFilters = previousFrom ? { ...chartFilters, since: previousFrom, until: chartFrom } : {};
    const radarRepos = selectedRadarRepos.length ? selectedRadarRepos : (selectedRepository ? [selectedRepository] : []);
    const tasks = Promise.all([
      getCommitAnalytics('summary', chartFilters),
      getCommitAnalytics('by-day', { ...chartFilters,       since: new Date(Date.now() - (timeRange === '7d' ? 6 : timeRange === '30d' ? 29 : timeRange === '180d' ? 179 : 89) * 86400000).toISOString() }),
      getCommitAnalytics('by-author', chartFilters),
      getCommitAnalytics('by-repo', chartFilters),
      getCommitAnalytics('ci-result-by-day', chartFilters),
      getCommitAnalytics('ci-latency', chartFilters),
      getCommitAnalytics('radar', { ...chartFilters, repositories: radarRepos.join(','), since: chartFrom, until: chartTo }),
      getCommitAnalytics('branches', { ...chartFilters, branch: '' }),
      previousFrom ? getCommitAnalytics('summary', previousFilters) : Promise.resolve(null),
      getCommitAnalytics('by-day', {
        ...filters,
        since: new Date(Date.now() - 13 * 86400000).toISOString(),
        until: new Date().toISOString()
      })
    ]);
    tasks.then((result) => {
      if (!active) return;
      setAnalytics({
        summary: result[0],
        byDay: result[1],
        byAuthor: result[2],
        byRepo: result[3],
        ciByDay: result[4],
        latency: result[5],
        radar: result[6],
        previousSummary: result[8],
        sparkline: result[9]
      });
      setBranches(result[7]);
    }).catch((cause) => {
      if (active) setError(cause.message || 'Không thể tải biểu đồ commit.');
    }).finally(() => {
      if (active) setChartsLoading(false);
    });
    return () => { active = false; };
  }, [filters, timeRange, selectedRadarRepos, selectedRepository]);

  const authors = analytics?.byAuthor ?? [];
  const branchOptions = branches;
  const total = data?.total ?? 0;
  const start = total ? (page - 1) * pageSize + 1 : 0;
  const end = Math.min(page * pageSize, total);
  const sparkline = analytics?.sparkline ?? [];
  const runSuccessRate = analytics?.summary?.linkedSuccessRate ?? 0;
  const currentSummary = analytics?.summary;
  const previousSummary = analytics?.previousSummary;
  const percentTrend = (current, previous) => previous
    ? Math.round(((current - previous) / Math.max(1, previous)) * 100)
    : 0;

  function sortColumn(next) {
    if (sortBy === next) setSortOrder((current) => current === 'desc' ? 'asc' : 'desc');
    else {
      setSortBy(next);
      setSortOrder('desc');
    }
  }

  async function handleExport() {
    setExporting(true);
    try {
      await exportCommits(filters);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setExporting(false);
    }
  }

  function applyDay(date) {
    setTimeRange('custom');
    setCustomFrom(date);
    setCustomTo(date);
  }

  return (
    <>
      <section className="page-intro commit-page-intro">
        <p className="muted">Lịch sử commit và kết quả workflow liên kết từ các kho lưu trữ đã kết nối.</p>
        <button type="button" className="button primary" onClick={handleExport} disabled={exporting}>
          {exporting ? 'Đang xuất…' : 'Xuất CSV'}
        </button>
      </section>

      <section className="commit-kpi-grid" aria-label="Thống kê commit">
        <CommitKpi label="Tổng lượt commit" value={currentSummary?.total ?? total} detail="Trong bộ lọc hiện tại" points={sparkline} trend={percentTrend(currentSummary?.total ?? 0, previousSummary?.total ?? 0)} />
        <CommitKpi label="Tác giả hoạt động" value={currentSummary?.authors ?? 0} detail="Tác giả duy nhất" points={sparkline} trend={percentTrend(currentSummary?.authors ?? 0, previousSummary?.authors ?? 0)} />
        <CommitKpi label="CI thành công" value={`${runSuccessRate.toFixed(1)}%`} detail="Trong commit có lượt chạy" points={sparkline} trend={percentTrend(runSuccessRate, previousSummary?.linkedSuccessRate ?? 0)} />
        <CommitKpi label="Thời gian phản hồi CI" value={formatDuration(analytics?.summary?.averageLatencySeconds)} detail="Commit đến workflow hoàn tất" points={sparkline} trend={percentTrend(analytics?.summary?.averageLatencySeconds ?? 0, previousSummary?.averageLatencySeconds ?? 0)} />
      </section>

      <section className="commit-chart-grid" aria-label="Biểu đồ lịch sử commit">
        <CommitBarChart data={analytics?.byDay ?? []} loading={chartsLoading} onDayClick={applyDay} />
        <CommitRepoChart
          data={analytics?.byRepo ?? []}
          loading={chartsLoading}
          onRepoClick={(repository) => setSelectedRepository((current) => current === repository ? '' : repository)}
        />
        <CommitStackedBarChart data={analytics?.ciByDay ?? []} loading={chartsLoading} />
        <CommitLineChart data={analytics?.latency ?? []} loading={chartsLoading} />
      </section>

      <section className="commit-radar-controls">
        <div>
          <strong>So sánh nhịp độ phát triển</strong>
          <span>Chọn tối đa 3 kho lưu trữ</span>
        </div>
        <div className="commit-radar-repo-select">
          {repositories.slice(0, 12).map((repo) => {
            const checked = selectedRadarRepos.includes(repo.fullName);
            return (
              <button
                type="button"
                key={repo._id}
                className={checked ? 'selected' : ''}
                onClick={() => setSelectedRadarRepos((current) => {
                  if (current.includes(repo.fullName)) return current.filter((name) => name !== repo.fullName);
                  if (current.length >= 3) return current;
                  return [...current, repo.fullName];
                })}
              >
                {repo.fullName}
              </button>
            );
          })}
        </div>
        <label><input type="checkbox" checked={comparePrevious} onChange={(event) => setComparePrevious(event.target.checked)} />So với kỳ trước</label>
      </section>
      <CommitRadarChart data={analytics?.radar} loading={chartsLoading} compare={comparePrevious} onCompareChange={setComparePrevious} />

      <section className="panel commit-table-panel">
        <div className="panel-heading">
          <div>
            <h2>Tổng hợp lịch sử commit</h2>
            <p className="muted">{selectedRepository || 'Tất cả kho lưu trữ'} · {total.toLocaleString('vi-VN')} lượt commit</p>
          </div>
          <button type="button" className="button secondary" onClick={handleExport} disabled={exporting}>{exporting ? 'Đang xuất…' : 'Xuất CSV'}</button>
        </div>

        <div className="commit-filter-bar">
          <div className="filter-group">
            <label htmlFor="commit-repository">Kho lưu trữ</label>
            <select id="commit-repository" className="select" value={selectedRepository} onChange={(event) => setSelectedRepository(event.target.value)}>
              <option value="">Tất cả kho lưu trữ</option>
              {repositories.map((repo) => <option key={repo._id} value={repo.fullName}>{repo.fullName}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="commit-timerange">Thời gian</label>
            <select id="commit-timerange" className="select" value={timeRange} onChange={(event) => setTimeRange(event.target.value)}>
              <option value="all">Toàn bộ thời gian</option>
              <option value="7d">7 ngày</option><option value="30d">30 ngày</option><option value="90d">90 ngày</option><option value="180d">6 tháng</option><option value="custom">Tùy chỉnh</option>
            </select>
          </div>
          {timeRange === 'custom' && (
            <>
              <div className="filter-group"><label htmlFor="commit-from">Từ ngày</label><input id="commit-from" className="select" type="date" value={customFrom} onChange={(event) => setCustomFrom(event.target.value)} /></div>
              <div className="filter-group"><label htmlFor="commit-to">Đến ngày</label><input id="commit-to" className="select" type="date" value={customTo} onChange={(event) => setCustomTo(event.target.value)} /></div>
            </>
          )}
          <div className="filter-group">
            <label htmlFor="commit-author">Tác giả</label>
            <select id="commit-author" className="select" value={selectedAuthor} onChange={(event) => setSelectedAuthor(event.target.value)}>
              <option value="">Tất cả tác giả</option>
              {authors.map((item) => <option key={item.name} value={item.name}>{item.name}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="commit-branch">Nhánh</label>
            <select id="commit-branch" className="select" value={selectedBranch} onChange={(event) => setSelectedBranch(event.target.value)}>
              <option value="">Tất cả nhánh</option>
              {branchOptions.map((branch) => <option key={branch} value={branch}>{branch}</option>)}
            </select>
          </div>
          <div className="filter-group">
            <label htmlFor="commit-ci">Kết quả workflow</label>
            <select id="commit-ci" className="select" value={ciResult} onChange={(event) => { setCiResult(event.target.value); setUnlinkedOnly(false); }}>
              <option value="">Tất cả kết quả</option><option value="success">Thành công</option><option value="failure">Thất bại</option><option value="in_progress">Đang chạy</option>
            </select>
          </div>
          <label className="commit-unlinked-filter"><input type="checkbox" checked={unlinkedOnly} onChange={(event) => { setUnlinkedOnly(event.target.checked); if (event.target.checked) setCiResult(''); }} />Chỉ commit chưa có lượt chạy</label>
          <div className="filter-group filter-search">
            <label htmlFor="commit-search">Tìm kiếm</label>
            <input id="commit-search" className="select" type="search" placeholder="Nội dung, tác giả hoặc SHA…" value={searchFilter} onChange={(event) => setSearchFilter(event.target.value)} />
          </div>
        </div>

        {(error || refreshError) && <ErrorState message={error || refreshError} />}
        {loading ? <Loading /> : !data?.items?.length ? (
          <div className="empty-state">Không có commit trong khoảng thời gian này.</div>
        ) : (
          <>
            <div className="table-wrap">
              <table className="commit-table">
                <thead>
                  <tr>
                    <th style={{ width: '90px' }}>Mã SHA</th>
                    <th>Nội dung commit</th>
                    <th><button type="button" className="commit-sort-button" onClick={() => sortColumn('repository')}>Kho lưu trữ{sortBy === 'repository' ? (sortOrder === 'asc' ? ' ↑' : ' ↓') : ''}</button></th>
                    <th className={branchOptions.length <= 1 ? 'commit-branch-compact' : ''}>Nhánh</th>
                    <th>Quy trình liên kết</th>
                    <th><button type="button" className="commit-sort-button" onClick={() => sortColumn('author')}>Tác giả{sortBy === 'author' ? (sortOrder === 'asc' ? ' ↑' : ' ↓') : ''}</button></th>
                    <th style={{ minWidth: '180px' }}><button type="button" className="commit-sort-button" onClick={() => sortColumn('time')}>Thời gian commit{sortBy === 'time' ? (sortOrder === 'asc' ? ' ↑' : ' ↓') : ''}</button></th>
                  </tr>
                </thead>
                <tbody>
                  {data.items.map((commit) => {
                    const message = commit.message || '';
                    const newline = message.indexOf('\n');
                    const title = (newline === -1 ? message : message.slice(0, newline)).trim();
                    const description = newline === -1 ? '' : message.slice(newline + 1).trim();
                    return (
                      <tr key={`${commit.repository?._id}-${commit.sha}`}>
                        <td><a className="commit-sha-pill" href={commit.htmlUrl || `https://github.com/${commit.repository?.fullName}/commit/${commit.sha}`} target="_blank" rel="noopener noreferrer" title="Mở commit trên GitHub">{commit.sha?.slice(0, 7) || '—'}</a></td>
                        <td className="commit-message-cell">
                          <div className="commit-message-inner" title={message || undefined}>
                            <strong className="commit-title">{title || 'Không có nội dung commit'}</strong>
                            {description && <span className="commit-desc" title={description}>{description}</span>}
                          </div>
                        </td>
                        <td><span className="commit-repo-badge">{commit.repository?.fullName || '—'}</span></td>
                        <td><code>{commit.branch || '—'}</code></td>
                        <td>{commit.runHtmlUrl ? (
                          <div className="commit-workflow-cell">
                            <a className="primary-link font-medium" href={commit.runHtmlUrl} target="_blank" rel="noopener noreferrer">{commit.workflow?.name || 'Quy trình'} #{commit.runNumber}</a>
                            <span className="commit-status"><RunStatus run={commit} /></span>
                          </div>
                        ) : <span className="commit-unlinked-badge">Chưa có lượt chạy</span>}</td>
                        <td><span className="commit-author-tag">{commit.actor || '—'}</span></td>
                        <td><div className="commit-time-box"><span className="commit-time-badge" title={commit.createdAt ? new Date(commit.createdAt).toISOString() : ''}>{getRelativeTime(commit.createdAt)}</span><span className="commit-time-exact">{formatExactDate(commit.createdAt)}</span></div></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="commit-pagination">
              <span className="table-summary">Hiển thị {start}–{end} / {total.toLocaleString('vi-VN')} lượt commit</span>
              <div className="commit-pagination-controls">
                <label htmlFor="commit-page-size">Dòng mỗi trang</label>
                <select id="commit-page-size" className="select" value={pageSize} onChange={(event) => setPageSize(Number(event.target.value))}>
                  <option value={25}>25</option><option value={50}>50</option><option value={100}>100</option>
                </select>
                <button type="button" className="button secondary" disabled={page <= 1 || loading} onClick={() => setPage((value) => Math.max(1, value - 1))}>Trước</button>
                <span>Trang {data.page} / {Math.max(1, data.pages)}</span>
                <button type="button" className="button secondary" disabled={page >= data.pages || loading} onClick={() => setPage((value) => value + 1)}>Sau</button>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  );
}
