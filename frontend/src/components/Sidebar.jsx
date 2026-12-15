import { NavLink } from 'react-router-dom';

const links = [
  { to: '/', label: 'Tổng quan' },
  { to: '/repositories', label: 'Kho lưu trữ' },
  { to: '/workflows', label: 'Quy trình' },
  { to: '/runs', label: 'Lượt chạy quy trình' },
  { to: '/commits', label: 'Lịch sử commit' },
  { to: '/statistics', label: 'Thống kê' }
];

export default function Sidebar() {
  return (
    <aside className="sidebar">
      <NavLink to="/" className="brand">
        <span className="brand-mark">GH</span>
        <span>Giám sát<span className="brand-light"> Actions</span></span>
      </NavLink>
      <p className="nav-caption">KHÔNG GIAN LÀM VIỆC</p>
      <nav>
        {links.map(({ to, label }) => (
          <NavLink
            key={to}
            to={to}
            end={to === '/'}
            className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
          >
            {label}
          </NavLink>
        ))}
      </nav>
    </aside>
  );
}
