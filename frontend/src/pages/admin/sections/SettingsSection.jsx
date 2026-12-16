import { useCallback, useEffect, useState } from 'react';
import InlineError from '../../../components/InlineError.jsx';
import PasswordField from '../../../components/PasswordField.jsx';
import StatusRow from '../../../components/StatusRow.jsx';
import {
  changeAdminPassword,
  getAdminSystemStatus
} from '../../../services/adminApi.js';

const initialPasswords = {
  currentPassword: '',
  newPassword: '',
  confirmPassword: ''
};

const requirements = [
  { id: 'length', label: 'Tối thiểu 14 ký tự', test: (value) => value.length >= 14 },
  { id: 'uppercase', label: 'Có ít nhất một chữ hoa', test: (value) => /[A-Z]/.test(value) },
  { id: 'lowercase', label: 'Có ít nhất một chữ thường', test: (value) => /[a-z]/.test(value) },
  { id: 'number', label: 'Có ít nhất một chữ số', test: (value) => /\d/.test(value) }
];

const unknownComponents = [
  { id: 'api', label: 'API', detail: 'Chưa kiểm tra' },
  { id: 'database', label: 'Cơ sở dữ liệu', detail: 'Chưa kiểm tra' },
  { id: 'github', label: 'Kết nối GitHub', detail: 'Chưa kiểm tra' },
  { id: 'last-sync', label: 'Lần đồng bộ gần nhất', detail: 'Chưa có dữ liệu đồng bộ' }
];

function displayError(cause, fallback) {
  const message = cause instanceof Error ? cause.message : '';
  if (!message || /failed to fetch|networkerror|load failed/i.test(message)) return fallback;
  return message;
}

function SettingsCardSkeleton() {
  return (
    <div className="settings-skeleton" aria-label="Đang tải trạng thái hệ thống">
      <span />
      <span />
      <span />
      <span />
    </div>
  );
}

export default function SettingsSection({ user }) {
  const [systemStatus, setSystemStatus] = useState(null);
  const [systemStatusLoading, setSystemStatusLoading] = useState(true);
  const [systemStatusError, setSystemStatusError] = useState('');
  const [systemStatusCheckedAt, setSystemStatusCheckedAt] = useState('');
  const [passwords, setPasswords] = useState(initialPasswords);
  const [passwordError, setPasswordError] = useState('');
  const [passwordMessage, setPasswordMessage] = useState('');
  const [savingPassword, setSavingPassword] = useState(false);
  const [passwordFieldVersion, setPasswordFieldVersion] = useState(0);

  const loadSystemStatus = useCallback(async () => {
    setSystemStatusLoading(true);
    setSystemStatusError('');
    try {
      const result = await getAdminSystemStatus();
      setSystemStatus(result);
      setSystemStatusCheckedAt(new Date().toISOString());
    } catch (cause) {
      setSystemStatus(null);
      setSystemStatusCheckedAt(new Date().toISOString());
      setSystemStatusError(displayError(
        cause,
        'Không thể tải trạng thái hệ thống. Vui lòng kiểm tra kết nối hoặc thử lại.'
      ));
    } finally {
      setSystemStatusLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSystemStatus();
  }, [loadSystemStatus]);

  const passwordResults = requirements.map((requirement) => ({
    ...requirement,
    passed: requirement.test(passwords.newPassword)
  }));
  const newPasswordValid = passwordResults.every((requirement) => requirement.passed);
  const confirmationMismatch = Boolean(
    passwords.confirmPassword && passwords.confirmPassword !== passwords.newPassword
  );
  const canSubmit = Boolean(
    passwords.currentPassword &&
    newPasswordValid &&
    passwords.confirmPassword &&
    !confirmationMismatch &&
    !savingPassword
  );

  function updatePassword(event) {
    const { name, value } = event.target;
    setPasswords((current) => ({ ...current, [name]: value }));
    setPasswordError('');
    setPasswordMessage('');
  }

  async function submitPassword() {
    if (!canSubmit) return;
    setSavingPassword(true);
    setPasswordError('');
    setPasswordMessage('');
    try {
      await changeAdminPassword({
        currentPassword: passwords.currentPassword,
        newPassword: passwords.newPassword
      });
      setPasswords(initialPasswords);
      setPasswordFieldVersion((current) => current + 1);
      setPasswordMessage('Đổi mật khẩu thành công.');
    } catch (cause) {
      setPasswordError(displayError(cause, 'Không thể đổi mật khẩu. Vui lòng thử lại.'));
    } finally {
      setSavingPassword(false);
    }
  }

  function handlePasswordSubmit(event) {
    event.preventDefault();
    submitPassword();
  }

  const components = systemStatus?.components ?? unknownComponents.map((component) => ({
    ...component,
    status: 'unknown',
    checkedAt: systemStatusCheckedAt
  }));

  return (
    <div className="admin-two-column settings-grid">
      <section className="panel admin-panel settings-card">
        <div className="panel-heading">
          <div>
            <h2>Cài đặt tài khoản quản trị</h2>
            <p className="muted">{user?.email || 'Tài khoản quản trị hiện tại'}</p>
          </div>
        </div>
        <div className="settings-card-content">
          <InlineError
            message={passwordError}
            onRetry={canSubmit ? submitPassword : undefined}
            onClose={() => setPasswordError('')}
          />
          {passwordMessage && <div className="notice admin-success" role="status">{passwordMessage}</div>}
          <form className="settings-password-form" onSubmit={handlePasswordSubmit}>
            <PasswordField
              key={`current-${passwordFieldVersion}`}
              id="admin-current-password"
              name="currentPassword"
              label="Mật khẩu hiện tại"
              value={passwords.currentPassword}
              onChange={updatePassword}
              autoComplete="current-password"
            />
            <div className="settings-password-group">
              <PasswordField
                key={`new-${passwordFieldVersion}`}
                id="admin-new-password"
                name="newPassword"
                label="Mật khẩu mới"
                value={passwords.newPassword}
                onChange={updatePassword}
                autoComplete="new-password"
                describedBy="admin-password-requirements"
              />
              <ul className="password-requirements" id="admin-password-requirements" aria-label="Yêu cầu mật khẩu">
                {passwordResults.map((requirement) => (
                  <li
                    className={requirement.passed ? 'requirement-met' : 'requirement-unmet'}
                    key={requirement.id}
                  >
                    <span aria-hidden="true">{requirement.passed ? '✓' : '○'}</span>
                    {requirement.label}
                  </li>
                ))}
              </ul>
            </div>
            <PasswordField
              key={`confirm-${passwordFieldVersion}`}
              id="admin-confirm-password"
              name="confirmPassword"
              label="Xác nhận mật khẩu mới"
              value={passwords.confirmPassword}
              onChange={updatePassword}
              autoComplete="new-password"
              error={confirmationMismatch ? 'Mật khẩu xác nhận chưa khớp.' : ''}
            />
            <button type="submit" className="button primary settings-submit-button" disabled={!canSubmit}>
              {savingPassword ? 'Đang đổi mật khẩu…' : 'Đổi mật khẩu'}
            </button>
          </form>
        </div>
      </section>

      <section className="panel admin-panel settings-card">
        <div className="panel-heading system-status-heading">
          <div>
            <h2>Trạng thái hệ thống</h2>
            <p className="muted">Tình trạng các dịch vụ được kết nối.</p>
          </div>
          <button
            type="button"
            className="button secondary button-sm"
            onClick={loadSystemStatus}
            disabled={systemStatusLoading}
          >
            {systemStatusLoading ? 'Đang kiểm tra…' : 'Kiểm tra lại'}
          </button>
        </div>
        <div className="settings-card-content">
          <InlineError
            message={systemStatusError}
            onRetry={loadSystemStatus}
            onClose={() => setSystemStatusError('')}
          />
          {systemStatusLoading ? (
            <SettingsCardSkeleton />
          ) : (
            <div className="system-status-list">
              {components.map((component) => (
                <StatusRow
                  key={component.id}
                  label={component.label}
                  status={systemStatusError ? 'unknown' : component.status}
                  detail={systemStatusError ? 'Không xác định' : component.detail}
                  checkedAt={component.checkedAt || systemStatusCheckedAt}
                  occurredAt={component.occurredAt}
                />
              ))}
            </div>
          )}
          <p className="settings-security-note">
            Token GitHub, API key và cấu hình môi trường được quản lý trong biến môi trường,
            không hiển thị trong cổng quản trị.
          </p>
        </div>
      </section>
    </div>
  );
}
