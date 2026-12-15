import { useEffect, useState } from 'react';
import { changeAdminPassword } from '../../../services/adminApi.js';
import { request } from '../../../services/api.js';

export default function SettingsSection({ user }) {
  const [serviceStatus, setServiceStatus] = useState('loading');
  const [passwords, setPasswords] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: ''
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    let active = true;
    request('/health')
      .then((result) => {
        if (active) setServiceStatus(result?.status === 'OK' ? 'online' : 'unavailable');
      })
      .catch(() => {
        if (active) setServiceStatus('unavailable');
      });
    return () => {
      active = false;
    };
  }, []);

  function updatePassword(event) {
    const { name, value } = event.target;
    setPasswords((current) => ({ ...current, [name]: value }));
  }

  async function submitPassword(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    if (passwords.newPassword !== passwords.confirmPassword) {
      setError('Mật khẩu mới và xác nhận mật khẩu không khớp.');
      return;
    }

    setSaving(true);
    try {
      await changeAdminPassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword
      });
      setPasswords({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setMessage('Đã đổi mật khẩu quản trị.');
    } catch (cause) {
      setError(cause.message || 'Không thể đổi mật khẩu.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="admin-two-column">
      <section className="panel admin-panel">
        <div className="panel-heading">
          <div>
            <h2>Cài đặt tài khoản quản trị</h2>
            <p className="muted">{user?.email || 'Tài khoản quản trị hiện tại'}</p>
          </div>
        </div>
        {error && <div className="notice error-notice" role="alert">{error}</div>}
        {message && <div className="notice admin-success" role="status">{message}</div>}
        <form className="admin-form-block" onSubmit={submitPassword}>
          <label>
            Mật khẩu hiện tại
            <input
              type="password"
              name="currentPassword"
              autoComplete="current-password"
              maxLength={256}
              value={passwords.currentPassword}
              onChange={updatePassword}
              required
            />
          </label>
          <label>
            Mật khẩu mới (ít nhất 14 ký tự)
            <input
              type="password"
              name="newPassword"
              autoComplete="new-password"
              minLength={14}
              maxLength={256}
              value={passwords.newPassword}
              onChange={updatePassword}
              required
            />
          </label>
          <label>
            Xác nhận mật khẩu mới
            <input
              type="password"
              name="confirmPassword"
              autoComplete="new-password"
              minLength={14}
              maxLength={256}
              value={passwords.confirmPassword}
              onChange={updatePassword}
              required
            />
          </label>
          <button type="submit" className="button primary button-sm" disabled={saving}>
            {saving ? 'Đang lưu...' : 'Đổi mật khẩu'}
          </button>
        </form>
      </section>

      <section className="panel admin-panel">
        <div className="panel-heading">
          <div>
            <h2>Trạng thái hệ thống</h2>
            <p className="muted">Kiểm tra tình trạng API mà không hiển thị thông tin bí mật.</p>
          </div>
        </div>
        <div className="admin-list">
          <div className="admin-list-row">
            <div>
              <strong>API</strong>
              <span className="muted text-sm">Health check</span>
            </div>
            <span className={`admin-state ${serviceStatus === 'online' ? 'enabled' : 'disabled'}`}>
              {serviceStatus === 'loading'
                ? 'Đang kiểm tra...'
                : serviceStatus === 'online'
                  ? 'Đang hoạt động'
                  : 'Không khả dụng'}
            </span>
          </div>
        </div>
        <p className="muted text-sm" style={{ padding: '0 22px 18px' }}>
          Token GitHub, API key và cấu hình môi trường được quản lý trong biến môi trường,
          không hiển thị trong cổng quản trị.
        </p>
      </section>
    </div>
  );
}
