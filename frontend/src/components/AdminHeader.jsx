export default function AdminHeader({ title, onHome, onSignOut }) {
  return (
    <header className="topbar admin-topbar">
      <div className="admin-header-title">
        <nav className="breadcrumb admin-breadcrumb" aria-label="Breadcrumb">
          <button type="button" className="breadcrumb-home-btn" onClick={onHome}>
            Cổng quản trị
          </button>
          <span aria-hidden="true">/</span>
          <span aria-current="page">{title}</span>
        </nav>
        <h1>{title}</h1>
      </div>
      <div className="admin-portal-actions">
        <button className="button secondary button-sm admin-logout" type="button" onClick={onSignOut}>
          Đăng xuất
        </button>
      </div>
    </header>
  );
}
