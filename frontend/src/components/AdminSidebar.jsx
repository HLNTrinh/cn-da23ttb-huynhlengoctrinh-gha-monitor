import { useState } from 'react';
import { Link } from 'react-router-dom';

const navigation = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'alerts', label: 'Cảnh báo' },
  { id: 'repositories', label: 'Kho lưu trữ' },
  { id: 'teams', label: 'Nhóm và thành viên' },
  { id: 'activity', label: 'Nhật ký hoạt động' },
  { id: 'settings', label: 'Cài đặt hệ thống' }
];

export default function AdminSidebar({ activeSection, unreadAlertsCount = 0, onNavigate }) {
  const [menuOpen, setMenuOpen] = useState(false);

  function selectSection(section) {
    onNavigate(section);
    setMenuOpen(false);
  }

  return (
    <aside className={`sidebar admin-sidebar${menuOpen ? ' mobile-open' : ''}`}>
      <Link to="/admin" className="brand admin-brand" onClick={() => selectSection('overview')}>
        <span className="brand-mark admin-brand-mark">GH</span>
        <span><span>Quản trị</span> <span className="admin-brand-accent">Hệ thống</span></span>
      </Link>
      <button
        type="button"
        className="admin-mobile-menu"
        aria-controls="admin-navigation"
        aria-expanded={menuOpen}
        onClick={() => setMenuOpen((open) => !open)}
      >
        <span>{menuOpen ? 'Đóng menu' : 'Menu quản trị'}</span>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          {menuOpen ? <path d="m6 6 12 12M18 6 6 18" /> : <path d="M4 6h16M4 12h16M4 18h16" />}
        </svg>
      </button>
      <nav id="admin-navigation" aria-label="Điều hướng quản trị">
        {navigation.map((item) => (
          <button
            className={`nav-link admin-nav-btn${activeSection === item.id ? ' active' : ''}`}
            type="button"
            key={item.id}
            aria-current={activeSection === item.id ? 'page' : undefined}
            onClick={() => selectSection(item.id)}
          >
            <span className="nav-text">{item.label}</span>
            {item.id === 'alerts' && unreadAlertsCount > 0 && (
              <span className="admin-nav-badge-pill" aria-label={`${unreadAlertsCount} cảnh báo chưa xem`}>
                {unreadAlertsCount}
              </span>
            )}
          </button>
        ))}
      </nav>
    </aside>
  );
}
