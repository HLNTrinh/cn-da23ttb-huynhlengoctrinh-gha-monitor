import { useEffect, useState } from 'react';
import {
  getAdminLoginsByDay,
  getAdminUsersByRole,
  getAdminAlertsByDay,
  getAdminSyncStatus,
  getAdminRecentActivity
} from '../../../services/adminApi.js';
import {
  AdminLineChart,
  AdminDonutChart,
  AdminStackedBarChart,
  AdminHorizontalBarChart
} from '../../../components/AdminCharts.jsx';
import StatCard from '../../../components/StatCard.jsx';
import AdminIcon from '../../../components/AdminIcon.jsx';

function relativeTime(dateValue) {
  if (!dateValue) return 'Không rõ';
  const timestamp = new Date(dateValue).getTime();
  if (!Number.isFinite(timestamp)) return 'Không rõ';
  const minutes = Math.max(0, Math.floor((Date.now() - timestamp) / 60000));
  if (minutes < 1) return 'vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

function SummaryRow({ label, value, state, stateLabel }) {
  return (
    <div className="admin-health-summary-row">
      <strong>{label}</strong>
      <span>{value}</span>
      <span className={`admin-health-summary-state ${state}`}>{stateLabel}</span>
    </div>
  );
}

function HealthSummary({ overview }) {
  const repositories = Number(overview?.repositories) || 0;
  const syncedRepositories = Number(overview?.syncedRepositories) || 0;
  const unreadAlerts = Number(overview?.unreadAlerts) || 0;
  const isSynced = repositories > 0 && repositories === syncedRepositories;
  const repositoryState = repositories === 0 ? 'unknown' : isSynced ? 'good' : 'warning';
  const repositoryStateLabel = repositories === 0 ? 'Chưa có kho' : isSynced ? 'Đã đồng bộ' : 'Cần kiểm tra';

  return (
    <section className="panel admin-chart-panel" aria-label="Tóm tắt vận hành">
      <div className="panel-heading">
        <div><h2>Tóm tắt vận hành</h2><p className="muted">Các chỉ số hiện tại của hệ thống</p></div>
      </div>
      <div className="admin-health-summary">
        <SummaryRow
          label="Đồng bộ repository"
          value={`${syncedRepositories} / ${repositories}`}
          state={repositoryState}
          stateLabel={repositoryStateLabel}
        />
        <SummaryRow
          label="Cảnh báo chưa xem"
          value={String(unreadAlerts)}
          state={unreadAlerts ? 'warning' : 'good'}
          stateLabel={unreadAlerts ? 'Cần xem' : 'Không có'}
        />
        <SummaryRow
          label="Người dùng hoạt động 7 ngày"
          value={String(Number(overview?.activeUsers) || 0)}
          state="unknown"
          stateLabel="Thống kê"
        />
      </div>
    </section>
  );
}

export default function OverviewSection({ user, overview, onNavigate }) {
  const [loginRange, setLoginRange] = useState('30');
  const [logins, setLogins] = useState([]);
  const [roles, setRoles] = useState([]);
  const [alertsByDay, setAlertsByDay] = useState([]);
  const [syncStatus, setSyncStatus] = useState([]);
  const [activity, setActivity] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loginsLoading, setLoginsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [roleData, alertData, syncData, activityData] = await Promise.all([
          getAdminUsersByRole(),
          getAdminAlertsByDay(loginRange),
          getAdminSyncStatus(),
          getAdminRecentActivity(8)
        ]);
        if (!active) return;
        setRoles(roleData);
        setAlertsByDay(alertData);
        setSyncStatus(syncData);
        setActivity(activityData);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => { active = false; };
  }, [loginRange]);

  useEffect(() => {
    let active = true;
    setLoginsLoading(true);
    getAdminLoginsByDay(loginRange)
      .then((items) => { if (active) setLogins(items); })
      .catch(() => { if (active) setLogins([]); })
      .finally(() => { if (active) setLoginsLoading(false); });
    return () => { active = false; };
  }, [loginRange]);

  const unread = Number(overview?.unreadAlerts) || 0;

  function openSection(section) {
    onNavigate && onNavigate(section);
  }

  return (
    <>
      <section className="admin-welcome-banner">
        <div>
          <span className="admin-welcome-eyebrow">GITHUB ACTIONS MONITOR</span>
          <h2>Chào mừng trở lại</h2>
          <p>{user?.email || user?.login || 'Quản trị viên'} · Quản lý hệ thống CI/CD tập trung</p>
        </div>
      </section>

      <section className="admin-metrics-grid" aria-label="Chỉ số tổng quan">
        <StatCard
          icon="database"
          label="Kho lưu trữ theo dõi"
          value={overview?.repositories ?? 0}
          hint={`Đã đồng bộ ${overview?.syncedRepositories ?? 0} / ${overview?.repositories ?? 0}`}
          hintAction
          hasComparison={false}
          onClick={() => openSection('repositories')}
        />
        <StatCard
          icon="bell"
          label="Quy tắc cảnh báo"
          value={overview?.alerts ?? 0}
          hint={`Đang bật ${overview?.enabledAlerts ?? overview?.alerts ?? 0}`}
          hasComparison={false}
          onClick={() => openSection('alerts')}
        />
        <StatCard
          icon="alert"
          label="Cảnh báo chưa xem"
          value={unread}
          hint={unread > 0 ? 'Cần kiểm tra ngay' : 'Không có cảnh báo mới'}
          hasComparison={false}
          warning={unread > 0}
          onClick={() => openSection('alerts')}
        />
        <StatCard
          icon="users"
          label="Người dùng"
          value={overview?.users ?? 0}
          hint={`Hoạt động 7 ngày: ${overview?.activeUsers ?? 0}`}
          hasComparison={false}
        />
      </section>

      <section className="admin-overview-charts">
        <AdminLineChart
          data={logins}
          loading={loginsLoading}
          title="Số lượt đăng nhập theo ngày"
          description="Tần suất đăng nhập tài khoản vào hệ thống."
          range={loginRange}
          onRangeChange={setLoginRange}
        />
        <AdminDonutChart data={roles} loading={loading} />
        <AdminStackedBarChart data={alertsByDay} loading={loading} />
        <AdminHorizontalBarChart data={syncStatus} loading={loading} />
      </section>

      <section className="admin-health-activity-grid">
        {loading
          ? <section className="panel admin-chart-panel"><div className="admin-chart-skeleton" aria-label="Đang tải tóm tắt vận hành" /></section>
          : <HealthSummary overview={overview} />}
        <section className="panel admin-chart-panel admin-activity-panel" aria-label="Hoạt động gần đây">
          <div className="panel-heading">
            <div><h2>Hoạt động gần đây</h2><p className="muted">8 nhật ký mới nhất</p></div>
            <button type="button" className="text-link" onClick={() => openSection('activity')}>Xem tất cả →</button>
          </div>
          {loading ? <div className="admin-chart-skeleton" aria-label="Đang tải hoạt động gần đây" /> : activity.length ? (
            <div className="admin-recent-list">
              {activity.map((item) => (
                <div className="admin-recent-row" key={item._id}>
                  <span className="admin-recent-avatar">{(item.actorLogin || 'S').slice(0, 1).toUpperCase()}</span>
                  <span className="admin-recent-copy">
                    <strong>{item.actorLogin || 'system'}</strong>
                    <small>{item.action}</small>
                  </span>
                  <time>{relativeTime(item.createdAt)}</time>
                </div>
              ))}
            </div>
          ) : <div className="admin-chart-empty">Chưa có hoạt động gần đây.</div>}
        </section>
      </section>

      <section className="panel admin-panel">
        <div className="panel-heading">
          <div><h2>Phân hệ quản trị nhanh</h2><p className="muted">Chọn chức năng cần điều chỉnh để mở phân hệ quản lý chi tiết</p></div>
        </div>
        <div className="admin-quick-links-grid">
          <button type="button" className="admin-quick-card" onClick={() => openSection('alerts')}>
            <span className="quick-icon"><AdminIcon name="bell" /></span>
            <span><strong>Quy tắc cảnh báo</strong><small>{overview?.enabledAlerts ?? overview?.alerts ?? 0} quy tắc đang bật</small></span>
          </button>
          <button type="button" className="admin-quick-card" onClick={() => openSection('repositories')}>
            <span className="quick-icon"><AdminIcon name="database" /></span>
            <span><strong>Kho lưu trữ</strong><small>{overview?.syncedRepositories ?? 0}/{overview?.repositories ?? 0} đã đồng bộ</small></span>
          </button>
          <button type="button" className="admin-quick-card" onClick={() => openSection('activity')}>
            <span className="quick-icon"><AdminIcon name="activity" /></span>
            <span><strong>Nhật ký hoạt động</strong><small>{activity.length} hoạt động gần nhất</small></span>
          </button>
        </div>
      </section>
    </>
  );
}
