import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useAuth } from '../auth/AuthContext.jsx';
import { getNotifications, markNotificationAsRead } from '../services/adminApi.js';

const titles = {
  '/': 'Tổng quan',
  '/repositories': 'Kho lưu trữ',
  '/workflows': 'Quy trình',
  '/runs': 'Lượt chạy quy trình',
  '/commits': 'Lịch sử commit',
  '/statistics': 'Thống kê',
  '/admin': 'Quản trị hệ thống'
};

export default function Header() {
  const { pathname } = useLocation();
  const { session, signOut } = useAuth();
  const [logoutError, setLogoutError] = useState('');
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState([]);
  const [notificationError, setNotificationError] = useState('');
  const notificationMenuRef = useRef(null);
  const title = pathname.startsWith('/runs/') ? 'Chi tiết lượt chạy quy trình'
    : pathname.startsWith('/repositories/') ? 'Chi tiết kho lưu trữ'
      : pathname.startsWith('/workflows/') ? 'Chi tiết quy trình'
        : titles[pathname] ?? 'GitHub Actions';

  async function handleSignOut() {
    setLogoutError('');
    try {
      await signOut();
    } catch (cause) {
      setLogoutError(cause.message);
    }
  }

  async function loadNotifications() {
    try {
      const result = await getNotifications({ limit: 8 });
      setNotifications(result?.items ?? []);
      setNotificationError('');
    } catch (cause) {
      setNotificationError(cause.message);
    }
  }

  async function readNotification(id) {
    await markNotificationAsRead(id);
    await loadNotifications();
  }

  useEffect(() => {
    if (!session?.authenticated) return;
    loadNotifications();
    const interval = window.setInterval(loadNotifications, 20000);
    return () => window.clearInterval(interval);
  }, [session?.authenticated]);

  useEffect(() => {
    function closeMenu(event) {
      if (notificationMenuRef.current && !notificationMenuRef.current.contains(event.target)) {
        setNotificationsOpen(false);
      }
    }
    document.addEventListener('mousedown', closeMenu);
    return () => document.removeEventListener('mousedown', closeMenu);
  }, []);

  const unreadCount = notifications.filter((item) => !item.readAt).length;

  return (
    <header className="topbar">
      <div>
        <span className="breadcrumb">
          <span>Giám sát Actions</span>
          <span>/</span>
          {title}
        </span>
        <h1>{title}</h1>
      </div>
      <div className="topbar-actions">
        {session?.user && (
          <div className="notification-menu" ref={notificationMenuRef}>
            <button
              type="button"
              className="notification-button"
              aria-label="Thông báo"
              aria-expanded={notificationsOpen}
              onClick={() => setNotificationsOpen((open) => !open)}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                <path d="M10 21h4" />
              </svg>
              {unreadCount > 0 && <span className="notification-badge">{unreadCount > 99 ? '99+' : unreadCount}</span>}
            </button>
            {notificationsOpen && (
              <div className="notification-dropdown">
                <div className="notification-dropdown-heading">
                  <strong>Thông báo</strong>
                  <span>{unreadCount} chưa đọc</span>
                </div>
                <div className="notification-list">
                  {notificationError && <p className="notification-empty">{notificationError}</p>}
                  {!notificationError && notifications.length === 0 && (
                    <p className="notification-empty">Chưa có thông báo nào.</p>
                  )}
                  {notifications.map((item) => (
                    <button
                      type="button"
                      key={item._id}
                      className={`notification-row${item.readAt ? '' : ' unread'}`}
                      onClick={() => !item.readAt && readNotification(item._id)}
                    >
                      <span className="notification-dot" />
                      <span>
                        <strong>{item.message || 'Thông báo Workflow'}</strong>
                        <small>{item.repository?.fullName || 'GitHub Actions'}</small>
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
        {session?.user && <span className="account-name">{session.user.name || session.user.login}</span>}
        {session?.user && <button className="button secondary logout-button" onClick={handleSignOut}>Đăng xuất</button>}
        {logoutError && <span className="logout-error" role="alert">{logoutError}</span>}
      </div>
    </header>
  );
}
