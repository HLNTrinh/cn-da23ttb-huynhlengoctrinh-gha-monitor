import { useState } from 'react';
import { setRepositoryMonitoring } from '../../../services/adminApi.js';
import { formatExactDate, getRelativeTime } from '../adminFormat.js';

const PAD = '24px'; // lề ngang dùng chung để mọi khối thẳng hàng với nhau

// Lưới cột cố định: thông tin | trạng thái | nút (đã bỏ cột icon)
const GRID = 'minmax(0, 1fr) 180px 170px';

const s = {
  stats: {
    display: 'grid',
    gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
    gap: '14px',
    padding: `0 ${PAD} 18px`
  },
  statCard: (active, color) => ({
    textAlign: 'left',
    cursor: 'pointer',
    padding: '14px 18px',
    borderRadius: '12px',
    border: `1.5px solid ${active ? color : '#e5e9f0'}`,
    background: active ? `${color}12` : '#fff',
    display: 'flex',
    flexDirection: 'column',
    gap: '4px'
  }),
  statLabel: { fontSize: '15px', color: '#6b7280' },
  statValue: (color) => ({ fontSize: '30px', fontWeight: 700, color, lineHeight: 1.1 }),
  toolbar: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    padding: `0 ${PAD} 14px`
  },
  search: { flex: 1, minWidth: 0, fontSize: '16px', padding: '10px 14px' },
  count: { flexShrink: 0, fontSize: '15px' },
  listWrap: { overflowX: 'auto' },
  list: { minWidth: '720px' },
  head: {
    display: 'grid',
    gridTemplateColumns: GRID,
    columnGap: '16px',
    alignItems: 'center',
    padding: `12px ${PAD}`,
    background: '#f8fafc',
    borderTop: '1px solid #eef0f4',
    borderBottom: '1px solid #eef0f4',
    fontSize: '13px',
    fontWeight: 600,
    color: '#6b7280',
    textTransform: 'uppercase',
    letterSpacing: '.03em'
  },
  row: (first) => ({
    display: 'grid',
    gridTemplateColumns: GRID,
    columnGap: '16px',
    alignItems: 'center',
    padding: `18px ${PAD}`,
    borderTop: first ? 'none' : '1px solid #eef0f4'
  }),
  info: { display: 'flex', flexDirection: 'column', gap: '6px', minWidth: 0 },
  name: {
    display: 'block',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    fontSize: '18px'
  },
  meta: {
    display: 'flex',
    alignItems: 'center',
    gap: '10px',
    fontSize: '15px',
    minWidth: 0,
    whiteSpace: 'nowrap',
    overflow: 'hidden'
  },
  chip: {
    flexShrink: 0,
    padding: '2px 10px',
    borderRadius: '999px',
    background: '#f3f4f6',
    fontSize: '14px'
  },
  status: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    whiteSpace: 'nowrap',
    fontSize: '15px'
  },
  dot: (on) => ({
    width: '9px',
    height: '9px',
    borderRadius: '50%',
    background: on ? '#16a34a' : '#9ca3af',
    marginRight: '8px',
    flexShrink: 0
  }),
  btn: {
    width: '100%',
    whiteSpace: 'nowrap',
    justifyContent: 'center',
    fontSize: '15px',
    padding: '10px 14px'
  },
  empty: { padding: '48px 24px', textAlign: 'center', color: '#6b7280', fontSize: '16px' }
};

const FILTERS = [
  { key: 'all', label: 'Tất cả', color: '#2563eb' },
  { key: 'on', label: 'Đang theo dõi', color: '#16a34a' },
  { key: 'off', label: 'Tạm dừng', color: '#6b7280' }
];

export default function RepositoriesSection({ repositories, busy, perform }) {
  const [repoSearch, setRepoSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const isOn = (r) => r.monitoringEnabled !== false;

  const counts = {
    all: repositories.length,
    on: repositories.filter(isOn).length,
    off: repositories.filter((r) => !isOn(r)).length
  };

  const term = repoSearch.trim().toLowerCase();
  const filtered = repositories.filter((r) => {
    if (!(r.fullName || '').toLowerCase().includes(term)) return false;
    if (filter === 'on') return isOn(r);
    if (filter === 'off') return !isOn(r);
    return true;
  });

  return (
    <section className="panel admin-panel">
      <div className="panel-heading">
        <div>
          <h2>Kho lưu trữ được giám sát</h2>
          <p className="muted">
            Bật hoặc tắt chức năng tự động theo dõi và bắt webhook cho từng kho lưu trữ.
          </p>
        </div>
      </div>

      <div style={s.stats}>
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            style={s.statCard(filter === f.key, f.color)}
            onClick={() => setFilter(f.key)}
          >
            <span style={s.statLabel}>{f.label}</span>
            <strong style={s.statValue(f.color)}>{counts[f.key]}</strong>
          </button>
        ))}
      </div>

      <div style={s.toolbar}>
        <input
          type="search"
          className="select"
          style={s.search}
          placeholder="Tìm kiếm theo tên kho lưu trữ..."
          value={repoSearch}
          onChange={(e) => setRepoSearch(e.target.value)}
        />
        <span className="muted" style={s.count}>
          {filtered.length}/{repositories.length} kho
        </span>
      </div>

      <div style={s.listWrap}>
        <div style={s.list}>
          <div style={s.head}>
            <span>Kho lưu trữ</span>
            <span style={{ textAlign: 'center' }}>Trạng thái</span>
            <span style={{ textAlign: 'center' }}>Thao tác</span>
          </div>

          {filtered.map((repository, index) => {
            const on = isOn(repository);
            const [owner, name] = (repository.fullName || '').split('/');

            return (
              <div key={repository._id} style={s.row(index === 0)}>
                <div style={s.info}>
                  <strong style={s.name} title={repository.fullName}>
                    {name ? (
                      <>
                        <span style={{ color: '#6b7280', fontWeight: 400 }}>{owner} / </span>
                        {name}
                      </>
                    ) : (
                      repository.fullName
                    )}
                  </strong>
                  <div style={s.meta}>
                    <span style={s.chip}>
                      <code>{repository.defaultBranch || 'main'}</code>
                    </span>
                    <span
                      className="muted"
                      style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}
                      title={repository.lastSyncedAt ? formatExactDate(repository.lastSyncedAt) : ''}
                    >
                      {repository.lastSyncedAt
                        ? `Đồng bộ ${getRelativeTime(repository.lastSyncedAt)}`
                        : 'Chưa từng đồng bộ'}
                    </span>
                  </div>
                </div>

                <div style={s.status}>
                  <span className={`admin-state ${on ? 'enabled' : 'disabled'}`}>
                    <span style={{ ...s.dot(on), display: 'inline-block' }} />
                    {on ? 'Đang theo dõi' : 'Tạm dừng'}
                  </span>
                </div>

                <button
                  className={`button button-sm ${on ? 'secondary' : 'primary'}`}
                  style={s.btn}
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    perform(
                      () => setRepositoryMonitoring(repository._id, !on),
                      on ? 'Đã tắt giám sát kho lưu trữ.' : 'Đã bật giám sát kho lưu trữ.'
                    )
                  }
                >
                  {on ? 'Dừng theo dõi' : 'Bật theo dõi'}
                </button>
              </div>
            );
          })}

          {!filtered.length && (
            <div style={s.empty}>
              {repoSearch || filter !== 'all'
                ? 'Không tìm thấy kho lưu trữ phù hợp.'
                : 'Chưa có kho lưu trữ nào.'}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}