import { useEffect, useState } from 'react';
import {
  getAdminLoginsByDay,
  getAdminUsersByRole,
  getAdminAlertsByDay,
  getAdminSyncStatus,
  getAdminHealthRadar,
  getAdminRecentActivity
} from '../../../services/adminApi.js';
import {
  AdminSparkline,
  AdminLineChart,
  AdminDonutChart,
  AdminStackedBarChart,
  AdminHorizontalBarChart,
  AdminHealthRadar
} from '../../../components/AdminCharts.jsx';

function relativeTime(dateValue) {
  if (!dateValue) return 'Không rõ';
  const diff = Date.now() - new Date(dateValue).getTime();
  const minutes = Math.max(0, Math.floor(diff / 60000));
  if (minutes < 1) return 'vừa xong';
  if (minutes < 60) return `${minutes} phút trước`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} giờ trước`;
  return `${Math.floor(hours / 24)} ngày trước`;
}

function Trend({ value = 0 }) {
  if (!value) return <span className="admin-trend neutral">Không thay đổi</span>;
  return (
    <span className={`admin-trend ${value > 0 ? 'up' : 'down'}`}>
      {value > 0 ? '↑' : '↓'} {Math.abs(value)}% so với kỳ trước
    </span>
  );
}

export default function OverviewSection({ user, overview, onNavigate }) {
  const [loginRange, setLoginRange] = useState('30');
  const [logins, setLogins] = useState([]);
  const [roles, setRoles] = useState([]);
  const [alertsByDay, setAlertsByDay] = useState([]);
  const [syncStatus, setSyncStatus] = useState([]);
  const [radar, setRadar] = useState({ axes: [], current: {}, previous: {}, total: 0 });
  const [activity, setActivity] = useState([]);
  const [compareRadar, setCompareRadar] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const [roleData, alertData, syncData, radarData, activityData] = await Promise.all([
          getAdminUsersByRole(),
          getAdminAlertsByDay(loginRange),
          getAdminSyncStatus(),
          getAdminHealthRadar(),
          getAdminRecentActivity(8)
        ]);
        if (!active) return;
        setRoles(roleData);
        setAlertsByDay(alertData);
        setSyncStatus(syncData);
        setRadar(radarData);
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
    getAdminLoginsByDay(loginRange)
      .then((items) => { if (active) setLogins(items); })
      .catch(() => { if (active) setLogins([]); });
    return () => { active = false; };
  }, [loginRange]);

  const unread = overview?.unreadAlerts ?? 0;
  const alertTrend = overview?.alertSparkline?.length
    ? Math.round(((overview.alertSparkline.at(-1)?.value ?? 0) - (overview.alertSparkline.at(-2)?.value ?? 0)) / Math.max(1, overview.alertSparkline.at(-2)?.value ?? 1) * 100)
    : 0;
  const loginTrend = overview?.loginSparkline?.length
    ? Math.round(((overview.loginSparkline.at(-1)?.value ?? 0) - (overview.loginSparkline.at(-2)?.value ?? 0)) / Math.max(1, overview.loginSparkline.at(-2)?.value ?? 1) * 100)
    : 0;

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
        <span className="admin-welcome-status"><i aria-hidden="true" />Khu vực quản trị</span>
      </section>

      <section className="admin-metrics-grid">
        <button type="button" className="admin-stat-card tone-green" onClick={() => openSection('repositories')}>
          <span className="admin-stat-icon icon-blue" aria-hidden="true">▦</span>
          <span className="admin-stat-data">
            <span className="admin-stat-label">Kho lưu trữ theo dõi</span>
            <strong className="admin-stat-value">{overview?.repositories ?? 0}</strong>
            <span className="admin-stat-hint">Đã đồng bộ {overview?.syncedRepositories ?? 0} / {overview?.repositories ?? 0}</span>
            <Trend value={0} />
          </span>
        </button>

        <button type="button" className="admin-stat-card tone-purple" onClick={() => openSection('alerts')}>
          <span className="admin-stat-icon icon-purple" aria-hidden="true">⚑</span>
          <span className="admin-stat-data">
            <span className="admin-stat-label">Quy tắc cảnh báo</span>
            <strong className="admin-stat-value">{overview?.alerts ?? 0}</strong>
            <span className="admin-stat-hint">Đang bật {overview?.enabledAlerts ?? overview?.alerts ?? 0}</span>
            <Trend value={0} />
          </span>
        </button>

        <button
          type="button"
          className={`admin-stat-card ${unread > 0 ? 'tone-orange' : 'tone-neutral'}`}
          onClick={() => openSection('alerts')}
        >
          <span className="admin-stat-icon icon-orange" aria-hidden="true">●</span>
          <span className="admin-stat-data">
            <span className="admin-stat-label">Cảnh báo chưa xem</span>
            <strong className="admin-stat-value">{unread}</strong>
            <span className={unread > 0 ? 'admin-stat-hint warning' : 'admin-stat-hint neutral'}>
              {unread > 0 ? 'Cần kiểm tra ngay →' : 'Không có cảnh báo mới'}
            </span>
            <span className="admin-sparkline-row">
              <AdminSparkline points={overview?.alertSparkline ?? []} color={unread > 0 ? '#f97316' : '#94a3b8'} />
              <Trend value={alertTrend} />
            </span>
          </span>
        </button>

        <div className="admin-stat-card tone-blue">
          <span className="admin-stat-icon icon-blue" aria-hidden="true">◎</span>
          <span className="admin-stat-data">
            <span className="admin-stat-label">Người dùng</span>
            <strong className="admin-stat-value">{overview?.users ?? 0}</strong>
            <span className="admin-stat-hint">Hoạt động trong 7 ngày: {overview?.activeUsers ?? 0}</span>
            <span className="admin-sparkline-row">
              <AdminSparkline points={overview?.loginSparkline ?? []} />
              <Trend value={loginTrend} />
            </span>
          </span>
        </div>
      </section>

      <section className="admin-overview-charts">
        <AdminLineChart
          data={logins}
          loading={loading}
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
        <AdminHealthRadar data={radar} loading={loading} compare={compareRadar} onCompareChange={setCompareRadar} />
        <section className="panel admin-chart-panel admin-activity-panel" aria-label="Hoạt động gần đây">
          <div className="panel-heading">
            <div><h2>Hoạt động gần đây</h2><p className="muted">8 nhật ký mới nhất</p></div>
            <button type="button" className="text-link" onClick={() => openSection('activity')}>Xem tất cả →</button>
          </div>
          {activity.length ? (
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
            <span className="quick-icon icon-purple">⚑</span>
            <span><strong>Quy tắc cảnh báo</strong><small>{overview?.enabledAlerts ?? overview?.alerts ?? 0} quy tắc đang bật</small></span>
          </button>
          <button type="button" className="admin-quick-card" onClick={() => openSection('repositories')}>
            <span className="quick-icon icon-blue">▦</span>
            <span><strong>Kho lưu trữ</strong><small>{overview?.syncedRepositories ?? 0}/{overview?.repositories ?? 0} đã đồng bộ</small></span>
          </button>
          <button type="button" className="admin-quick-card" onClick={() => openSection('activity')}>
            <span className="quick-icon icon-orange">≡</span>
            <span><strong>Nhật ký hoạt động</strong><small>{activity.length} hoạt động gần nhất</small></span>
          </button>
        </div>
      </section>
    </>
  );
}
