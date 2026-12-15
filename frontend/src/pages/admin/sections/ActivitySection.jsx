import { useEffect, useState } from 'react';
import { getActivityLog } from '../../../services/adminApi.js';
import {
  formatAction,
  formatExactDate,
  getActionCategory,
  getRelativeTime
} from '../adminFormat.js';

const PAD = '24px';
const GRID = '190px minmax(0, 1fr) 150px';
const PAGE_SIZE = 50;
const EMPTY_FILTERS = {
  from: '',
  to: '',
  actor: '',
  action: '',
  targetType: ''
};

const ACTION_COLORS = {
  login: { background: '#eef4ff', color: '#1d4ed8' },
  create: { background: '#ecfdf3', color: '#15803d' },
  update: { background: '#fff7ed', color: '#c2410c' },
  delete: { background: '#fef2f2', color: '#dc2626' },
  sync: { background: '#f5f3ff', color: '#7c3aed' },
  other: { background: '#f1f5f9', color: '#475569' }
};
const CATEGORY_LABELS = [
  ['login', 'Đăng nhập'],
  ['create', 'Thêm mới'],
  ['update', 'Cập nhật'],
  ['delete', 'Xóa'],
  ['sync', 'Đồng bộ']
];

function csvCell(value) {
  const text = value == null ? '' : String(value);
  const safeText = /^[\s]*[=+\-@]/.test(text) ? `'${text}` : text;
  return `"${safeText.replace(/"/g, '""')}"`;
}

function csvDetails(value) {
  return value == null ? '' : JSON.stringify(value);
}

function localDateBoundary(value, nextDay = false) {
  if (!value) return '';
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day + (nextDay ? 1 : 0)).toISOString();
}

function getTargetLabel(entry) {
  if (entry.target) return entry.target;
  if (/^(?:auth|admin)\.(?:login|logout)$/i.test(entry.action)) return entry.actorLogin || 'Tài khoản';
  if (/^repository\.sync\.all$/i.test(entry.action)) return 'Tất cả repository';
  if (/^repository\.sync(?:\.|$)/i.test(entry.action)) return 'Repository';
  return '—';
}

const s = {
  filters: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
    gap: '12px',
    padding: `0 ${PAD} 16px`
  },
  legend: {
    display: 'flex',
    flexWrap: 'wrap',
    gap: '8px',
    padding: `0 ${PAD} 16px`
  },
  legendItem: {
    padding: '4px 10px',
    borderRadius: '999px',
    fontSize: '12px',
    fontWeight: 600
  },
  field: {
    display: 'flex',
    flexDirection: 'column',
    gap: '6px',
    minWidth: 0,
    fontSize: '13px',
    fontWeight: 600,
    color: '#475569'
  },
  filterActions: {
    display: 'flex',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '10px',
    gridColumn: '1 / -1'
  },
  rowButton: (first) => ({
    display: 'grid',
    gridTemplateColumns: GRID,
    columnGap: '14px',
    alignItems: 'center',
    width: '100%',
    padding: `12px ${PAD}`,
    border: 'none',
    borderTop: first ? 'none' : '1px solid #eef0f4',
    background: '#fff',
    color: 'inherit',
    font: 'inherit',
    textAlign: 'left',
    cursor: 'pointer'
  }),
  listWrap: { overflowX: 'auto' },
  list: { minWidth: '640px' },
  head: {
    display: 'grid',
    gridTemplateColumns: GRID,
    columnGap: '14px',
    alignItems: 'center',
    padding: `10px ${PAD}`,
    background: '#f8fafc',
    borderTop: '1px solid #eef0f4',
    borderBottom: '1px solid #eef0f4',
    fontSize: '12px',
    fontWeight: 600,
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: '.03em'
  },
  badge: {
    display: 'block',
    width: '100%',
    boxSizing: 'border-box',
    padding: '4px 10px',
    borderRadius: '999px',
    fontSize: '12px',
    fontWeight: 600,
    textAlign: 'center',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  details: {
    display: 'flex',
    flexDirection: 'column',
    gap: '2px',
    minWidth: 0
  },
  oneLine: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap'
  },
  time: {
    display: 'flex',
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: '2px',
    textAlign: 'right',
    whiteSpace: 'nowrap'
  },
  footer: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: '12px',
    padding: `14px ${PAD}`
  },
  empty: { padding: '40px 24px', textAlign: 'center', color: '#6b7280' }
};

export default function ActivitySection() {
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(EMPTY_FILTERS);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(PAGE_SIZE);
  const [activity, setActivity] = useState([]);
  const [total, setTotal] = useState(0);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState('');
  const [selectedEntry, setSelectedEntry] = useState(null);

  useEffect(() => {
    let active = true;

    async function loadActivity() {
      setLoading(true);
      setError('');
      const params = {
        page,
        limit: pageSize,
        actor: appliedFilters.actor,
        action: appliedFilters.action,
        targetType: appliedFilters.targetType,
        from: localDateBoundary(appliedFilters.from),
        to: localDateBoundary(appliedFilters.to, true)
      };

      try {
        const result = await getActivityLog(params);
        if (active) {
          setActivity(result?.items ?? []);
          setTotal(result?.total ?? 0);
          setPages(result?.pages ?? 0);
        }
      } catch (cause) {
        if (active) {
          setError(cause.message || 'Không thể tải nhật ký hoạt động.');
          setActivity([]);
          setTotal(0);
          setPages(0);
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    loadActivity();
    return () => {
      active = false;
    };
  }, [appliedFilters, page, pageSize]);

  useEffect(() => {
    if (!selectedEntry) return undefined;

    function closeOnEscape(event) {
      if (event.key === 'Escape') setSelectedEntry(null);
    }

    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [selectedEntry]);

  function applyFilters(event) {
    event.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  }

  function resetFilters() {
    setFilters(EMPTY_FILTERS);
    setAppliedFilters(EMPTY_FILTERS);
    setPage(1);
  }

  function updateFilter(event) {
    const { name, value } = event.target;
    setFilters((current) => ({ ...current, [name]: value }));
  }

  async function exportCsv() {
    setExporting(true);
    setError('');

    try {
      const rows = [];
      let exportPage = 1;
      let exportPages = 1;

      while (exportPage <= exportPages) {
        const result = await getActivityLog({
          page: exportPage,
          limit: 100,
          actor: appliedFilters.actor,
          action: appliedFilters.action,
          targetType: appliedFilters.targetType,
          from: localDateBoundary(appliedFilters.from),
          to: localDateBoundary(appliedFilters.to, true)
        });
        rows.push(...(result?.items ?? []));
        exportPages = result?.pages ?? 0;
        exportPage += 1;
      }

      const headers = [
        'Người thực hiện',
        'Hành động',
        'Đối tượng',
        'Thời gian',
        'Trước thay đổi',
        'Sau thay đổi'
      ];
      const lines = rows.map((entry) => [
        entry.actorLogin,
        formatAction(entry.action),
        entry.target,
        formatExactDate(entry.createdAt),
        csvDetails(entry.details?.before),
        csvDetails(entry.details?.after)
      ]);
      const csv = [headers, ...lines].map((line) => line.map(csvCell).join(',')).join('\r\n');
      const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = 'nhat-ky-hoat-dong.csv';
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    } catch (cause) {
      setError(cause.message || 'Không thể xuất nhật ký hoạt động.');
    } finally {
      setExporting(false);
    }
  }

  return (
    <section className="panel admin-panel">
      <div className="panel-heading">
        <div>
          <h2>Nhật ký hoạt động hệ thống</h2>
          <p className="muted">
            Lọc theo thời gian, người thực hiện, hành động và đối tượng.
          </p>
        </div>
      </div>

      <div style={s.legend} role="group" aria-label="Chú giải màu hành động">
        {CATEGORY_LABELS.map(([category, label]) => (
          <span
            key={category}
            style={{ ...s.legendItem, ...ACTION_COLORS[category] }}
          >
            {label}
          </span>
        ))}
      </div>

      <form style={s.filters} onSubmit={applyFilters}>
        <label style={s.field}>
          Từ ngày
          <input
            type="date"
            className="select"
            name="from"
            value={filters.from}
            max={filters.to || undefined}
            onChange={updateFilter}
          />
        </label>
        <label style={s.field}>
          Đến ngày
          <input
            type="date"
            className="select"
            name="to"
            value={filters.to}
            min={filters.from || undefined}
            onChange={updateFilter}
          />
        </label>
        <label style={s.field}>
          Người thực hiện
          <input
            type="search"
            className="select"
            name="actor"
            value={filters.actor}
            maxLength={100}
            placeholder="Nhập tên hoặc email"
            onChange={updateFilter}
          />
        </label>
        <label style={s.field}>
          Loại hành động
          <select className="select" name="action" value={filters.action} onChange={updateFilter}>
            <option value="">Tất cả hành động</option>
            <option value="login">Đăng nhập / đăng xuất</option>
            <option value="create">Thêm mới</option>
            <option value="update">Cập nhật</option>
            <option value="delete">Xóa</option>
            <option value="sync">Đồng bộ</option>
          </select>
        </label>
        <label style={s.field}>
          Đối tượng
          <select
            className="select"
            name="targetType"
            value={filters.targetType}
            onChange={updateFilter}
          >
            <option value="">Tất cả đối tượng</option>
            <option value="repository">Repository</option>
            <option value="account">Tài khoản</option>
          </select>
        </label>
        <div style={s.filterActions}>
          <button type="submit" className="button primary button-sm">
            Lọc nhật ký
          </button>
          <button type="button" className="button secondary button-sm" onClick={resetFilters}>
            Xóa bộ lọc
          </button>
          <button
            type="button"
            className="button secondary button-sm"
            onClick={exportCsv}
            disabled={exporting}
          >
            {exporting ? 'Đang xuất...' : 'Xuất CSV'}
          </button>
          <span className="muted text-sm">{total} mục</span>
        </div>
      </form>

      {error && <div className="notice error-notice" role="alert">{error}</div>}

      <div style={s.listWrap}>
        <div style={s.list}>
          <div style={s.head}>
            <span style={{ textAlign: 'center' }}>Hành động</span>
            <span>Chi tiết</span>
            <span style={{ textAlign: 'right' }}>Thời gian</span>
          </div>

          {activity.map((entry, index) => {
            const target = getTargetLabel(entry);
            const detailTitle = `Người thực hiện: ${entry.actorLogin}${
              target !== '—' ? ` · Đối tượng: ${target}` : ''
            }`;
            const category = getActionCategory(entry.action);

            return (
              <button
                type="button"
                style={s.rowButton(index === 0)}
                key={entry._id}
                title="Xem chi tiết hoạt động"
                onClick={() => setSelectedEntry(entry)}
              >
                <span
                  style={{ ...s.badge, ...ACTION_COLORS[category] }}
                  title={formatAction(entry.action)}
                >
                  {formatAction(entry.action)}
                </span>

                <div style={s.details} title={detailTitle}>
                  <span style={s.oneLine}>
                    Người thực hiện: <strong>{entry.actorLogin}</strong>
                  </span>
                  {target !== '—' && (
                    <span className="muted text-sm" style={s.oneLine}>
                      Đối tượng: {target}
                    </span>
                  )}
                </div>

                <div style={s.time}>
                  <span>{getRelativeTime(entry.createdAt)}</span>
                  <small className="muted text-xs">{formatExactDate(entry.createdAt)}</small>
                </div>
              </button>
            );
          })}

          {!loading && !error && !activity.length && (
            <div style={s.empty}>Không tìm thấy hoạt động phù hợp.</div>
          )}
          {loading && <div style={s.empty}>Đang tải nhật ký hoạt động...</div>}
        </div>
      </div>

      <div style={s.footer}>
        <span className="muted text-sm">
          Trang {pages ? page : 0}/{pages} · {total} mục
        </span>
        <div className="button-row">
          <label className="muted text-sm">
            Số dòng:
            {' '}
            <select
              className="select"
              value={pageSize}
              onChange={(event) => {
                setPageSize(Number(event.target.value));
                setPage(1);
              }}
            >
              <option value={10}>10</option>
              <option value={20}>20</option>
              <option value={50}>50</option>
            </select>
          </label>
          <button
            type="button"
            className="button secondary button-sm"
            disabled={loading || page <= 1}
            onClick={() => setPage((current) => Math.max(1, current - 1))}
          >
            Trước
          </button>
          <button
            type="button"
            className="button secondary button-sm"
            disabled={loading || page >= pages}
            onClick={() => setPage((current) => current + 1)}
          >
            Sau
          </button>
        </div>
      </div>

      {selectedEntry && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 1000,
            display: 'grid',
            placeItems: 'center',
            padding: '20px',
            background: 'rgba(15, 23, 42, .55)'
          }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setSelectedEntry(null);
          }}
        >
          <section
            className="panel"
            role="dialog"
            aria-modal="true"
            aria-labelledby="activity-detail-title"
            style={{ width: 'min(640px, 100%)', maxHeight: '85vh', overflowY: 'auto', padding: '24px' }}
          >
            <div className="panel-heading">
              <h2 id="activity-detail-title">Chi tiết hoạt động</h2>
              <button
                type="button"
                className="button secondary button-sm"
                onClick={() => setSelectedEntry(null)}
              >
                Đóng
              </button>
            </div>
            <dl style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '10px 16px' }}>
              <dt className="muted">Người thực hiện</dt>
              <dd>{selectedEntry.actorLogin || '—'}</dd>
              <dt className="muted">Hành động</dt>
              <dd>{formatAction(selectedEntry.action)}</dd>
              <dt className="muted">Đối tượng</dt>
              <dd>{getTargetLabel(selectedEntry)}</dd>
              <dt className="muted">Thời gian</dt>
              <dd>{formatExactDate(selectedEntry.createdAt)}</dd>
            </dl>
            <h3>Nội dung trước khi thay đổi</h3>
            <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {selectedEntry.details?.before === undefined
                ? 'Không có dữ liệu trước thay đổi.'
                : JSON.stringify(selectedEntry.details.before, null, 2)}
            </pre>
            <h3>Nội dung sau khi thay đổi</h3>
            <pre style={{ whiteSpace: 'pre-wrap', overflowWrap: 'anywhere' }}>
              {selectedEntry.details?.after === undefined
                ? 'Không có dữ liệu sau thay đổi.'
                : JSON.stringify(selectedEntry.details.after, null, 2)}
            </pre>
          </section>
        </div>
      )}
    </section>
  );
}
