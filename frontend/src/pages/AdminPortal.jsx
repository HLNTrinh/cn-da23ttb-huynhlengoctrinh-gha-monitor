import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Admin from './Admin.jsx';
import AdminLogin from './AdminLogin.jsx';
import AdminHeader from '../components/AdminHeader.jsx';
import AdminSidebar from '../components/AdminSidebar.jsx';
import { getAdminSession, logoutAdmin, getAlertHistory } from '../services/adminApi.js';
import { Loading } from '../components/PageState.jsx';

export default function AdminPortal() {
  const navigate = useNavigate();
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
    return <AdminLogin onSuccess={(result) => {
      setSession(result);
      navigate('/admin', { replace: true });
    }} />;
  }

  async function signOut() {
    await logoutAdmin();
    setSession({ authenticated: false, user: null });
  }

  const activeTitle = {
    overview: 'Tổng quan',
    alerts: 'Cảnh báo',
    repositories: 'Kho lưu trữ',
    teams: 'Nhóm và thành viên',
    activity: 'Nhật ký hoạt động',
    settings: 'Cài đặt hệ thống'
  }[activeSection] ?? 'Tổng quan';

  return (
    <div className="app-shell admin-shell">
      <AdminSidebar
        activeSection={activeSection}
        unreadAlertsCount={unreadAlertsCount}
        onNavigate={setActiveSection}
      />

      <main className="main-area admin-main-area">
        <AdminHeader
          title={activeTitle}
          onHome={() => setActiveSection('overview')}
          onSignOut={signOut}
        />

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