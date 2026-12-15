import { useState } from 'react';
import { loginAdmin } from '../services/adminApi.js';

export default function AdminLogin({ onSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      const session = await loginAdmin({ email, password });
      await onSuccess(session);
    } catch (cause) {
      setError(cause.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="admin-login-page">
      <div className="admin-login-layout">
        <section className="admin-login-intro">
          <div className="admin-login-intro-mark" aria-hidden="true">GH</div>
          <p className="admin-login-kicker">GITHUB ACTIONS MONITOR</p>
          <h2>
            Quản trị CI/CD
            <span>gọn gàng hơn.</span>
          </h2>
          <p className="admin-login-intro-copy">
            Theo dõi repository, workflow và hoạt động hệ thống từ một không gian quản trị tập trung.
          </p>
          <div className="admin-login-feature-list">
            <span><i aria-hidden="true" /> Theo dõi trạng thái workflow</span>
            <span><i aria-hidden="true" /> Quản lý tài khoản và quyền truy cập</span>
            <span><i aria-hidden="true" /> Xem nhật ký hoạt động minh bạch</span>
          </div>
          <span className="admin-login-security">CỔNG QUẢN TRỊ BẢO MẬT</span>
        </section>

        <section className="admin-login-card">
          <div className="admin-login-mark" aria-hidden="true">A</div>
          <p className="eyebrow">CHÀO MỪNG TRỞ LẠI</p>
          <h1>Đăng nhập quản trị</h1>
          <p className="muted">Sử dụng tài khoản quản trị riêng để tiếp tục.</p>
          {error && <div className="notice error-notice" role="alert">{error}</div>}
          <form onSubmit={handleSubmit}>
            <label>
              Email quản trị
              <input
                type="email"
                autoComplete="username"
                maxLength="254"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
              />
            </label>
            <label>
              Mật khẩu
              <input
                type="password"
                autoComplete="current-password"
                maxLength="256"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
              />
            </label>
            <button className="button primary" type="submit" disabled={submitting}>
              {submitting ? 'Đang đăng nhập...' : 'Đăng nhập quản trị viên'}
            </button>
          </form>
          <p className="admin-login-footnote">Phiên đăng nhập được mã hóa và bảo vệ.</p>
        </section>
      </div>
    </main>
  );
}
