import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Admin from './Admin.jsx';
import AdminLogin from './AdminLogin.jsx';
import { useAuth } from '../auth/AuthContext.jsx';
import { getAdminSession, logoutAdmin, getAlertHistory } from '../services/adminApi.js';
import { Loading } from '../components/PageState.jsx';

const adminNavigation = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'alerts', label: 'Cảnh báo' },
  { id: 'repositories', label: 'Kho lưu trữ' },
  { id: 'activity', label: 'Nhật ký hoạt động' },
  { id: 'settings', label: 'Cài đặt hệ thống' }
];

export default function AdminPortal() {
  const navigate = useNavigate();
  const { refreshSession } = useAuth();
  const [session, setSession] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeSection, setActiveSection] = useState('overview');
  const [unreadAlertsCount, setUnreadAlertsCount] = useState(0);

  useEffect(() => {
    let active = true;
    getAdminSession()
      .then((result) => { if (active) setSession(result); })
      .catch((cause) => { if (active) setError(cause.message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  // Poll alert count for sidebar badge
  useEffect(() => {
    let active = true;
    if (!session?.authenticated) return;

    const fetchAlerts = () => {
      getAlertHistory()
        .then((res) => {
          if (active && res?.items) {
            const unread = res.items.filter((item) => !item.readAt).length;
            setUnreadAlertsCount(unread);
          }
        })
        .catch(() => {});
    };

    fetchAlerts();
    const interval = setInterval(fetchAlerts, 20000);
    return () => {
      active = false;
      clearInterval(interval);
    };
  }, [session?.authenticated]);

  if (loading) return <Loading />;
  if (error) return <main className="admin-login-page"><div className="notice error-notice" role="alert">{error}</div></main>;
  if (!session?.authenticated) {
    return <AdminLogin onSuccess={async (result) => {
      await refreshSession();
      setSession(result);
      navigate('/admin', { replace: true });
    }} />;
  }

  async function signOut() {
    await logoutAdmin();
    setSession({ authenticated: false, user: null });
    await refreshSession();
  }

  const activeTitle = adminNavigation.find((item) => item.id === activeSection)?.label ?? 'Tổng quan';

  return (
    <div className="app-shell admin-shell">
      <aside className="sidebar admin-sidebar">
        <a href="/admin" className="brand admin-brand">
          <span>
            Quản trị
            <span
              className="brand-light"
              style={{
                background: 'linear-gradient(90deg, #4f46e5, #2563eb)',
                WebkitBackgroundClip: 'text',
                backgroundClip: 'text',
                WebkitTextFillColor: 'transparent',
                color: '#2563eb', // dự phòng nếu trình duyệt không hỗ trợ
                fontWeight: 700
              }}
            >
              {' '}Hệ thống
            </span>
          </span>
        </a>
        <nav aria-label="Điều hướng quản trị">
          {adminNavigation.map((item) => {
            const isAlertItem = item.id === 'alerts';
            return (
              <button
                className={`nav-link admin-nav-btn${activeSection === item.id ? ' active' : ''}`}
                type="button"
                key={item.id}
                aria-current={activeSection === item.id ? 'page' : undefined}
                onClick={() => setActiveSection(item.id)}
              >
                <span className="nav-text">{item.label}</span>
                {isAlertItem && unreadAlertsCount > 0 && (
                  <span className="admin-nav-badge-pill" title={`${unreadAlertsCount} cảnh báo chưa đọc`}>
                    {unreadAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="main-area admin-main-area">
        <header className="topbar admin-topbar">
          <div>
            <span className="breadcrumb">
              <button
                type="button"
                className="breadcrumb-home-btn"
                onClick={() => setActiveSection('overview')}
              >
                Cổng quản trị
              </button>
              <span>/</span>
              {activeTitle}
            </span>
            <h1>{activeTitle}</h1>
          </div>
          <div className="admin-portal-actions">
            <button className="button danger button-sm logout-btn" type="button" onClick={signOut}>
              Đăng xuất
            </button>
          </div>
        </header>

        <div className="page-content admin-portal-content">
          <Admin
            user={session.user}
            activeSection={activeSection}
            onNavigate={(section) => setActiveSection(section)}
          />
        </div>
      </main>
    </div>
  );
}