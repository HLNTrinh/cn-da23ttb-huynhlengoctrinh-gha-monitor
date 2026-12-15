import { useState } from 'react';
import {
  addAdminAccount,
  deleteAdminAccount,
  updateAdminAccount
} from '../../../services/adminApi.js';

export default function AccountsSection({ accounts, busy, perform }) {
  const [githubLogin, setGithubLogin] = useState('');
  const [search, setSearch] = useState('');
  const filteredAccounts = accounts.filter((account) =>
    `${account.githubLogin} ${account.name}`.toLowerCase().includes(search.trim().toLowerCase())
  );

  function createAccount(event) {
    event.preventDefault();
    perform(async () => {
      await addAdminAccount({ githubLogin: githubLogin.trim(), role: 'viewer' });
      setGithubLogin('');
    }, 'Đã thêm tài khoản GitHub.');
  }

  return (
    <section className="panel admin-panel">
      <div className="panel-heading">
        <div>
          <h2>Quản lý tài khoản</h2>
          <p className="muted">Quản lý các tài khoản GitHub được phép truy cập hệ thống.</p>
        </div>
      </div>

      <form className="admin-form-block" onSubmit={createAccount}>
        <label>
          Tên đăng nhập GitHub
          <input
            value={githubLogin}
            onChange={(event) => setGithubLogin(event.target.value)}
            placeholder="ví dụ: octocat"
            maxLength={39}
            pattern="[A-Za-z0-9-]+"
            required
          />
        </label>
        <button type="submit" className="button primary button-sm" disabled={busy}>
          Thêm tài khoản
        </button>
      </form>

      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          padding: '0 24px 16px'
        }}
      >
        <input
          type="search"
          className="select"
          style={{ flex: 1, minWidth: 0 }}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Tìm tài khoản..."
          aria-label="Tìm tài khoản GitHub"
        />
        <span className="muted text-sm">{filteredAccounts.length}/{accounts.length} tài khoản</span>
      </div>

      <div className="admin-list">
        {filteredAccounts.map((account) => (
          <div className="admin-list-row" key={account._id}>
            <div className="admin-account-info">
              <strong>{account.name || account.githubLogin}</strong>
              <span className="muted text-sm">@{account.githubLogin}</span>
            </div>
            <span
              className={`admin-state ${account.active ? 'enabled' : 'disabled'}`}
              style={{ flexShrink: 0, color: account.active ? '#168558' : '#b42335' }}
            >
              {account.active ? 'Đang hoạt động' : 'Đã khóa'}
            </span>
            <div className="admin-table-actions">
              <button
                type="button"
                className={`button button-sm ${account.active ? 'secondary' : 'primary'}`}
                disabled={busy}
                onClick={() => perform(
                  () => updateAdminAccount(account._id, { active: !account.active }),
                  account.active ? 'Đã khóa tài khoản.' : 'Đã mở khóa tài khoản.'
                )}
              >
                {account.active ? 'Khóa' : 'Mở khóa'}
              </button>
              <button
                type="button"
                className="button danger button-sm"
                disabled={busy}
                onClick={() => {
                  if (window.confirm(`Xóa quyền truy cập của @${account.githubLogin}?`)) {
                    perform(
                      () => deleteAdminAccount(account._id),
                      'Đã xóa tài khoản khỏi danh sách truy cập.'
                    );
                  }
                }}
              >
                Xóa
              </button>
            </div>
          </div>
        ))}
        {!filteredAccounts.length && (
          <p className="admin-empty">
            {accounts.length ? 'Không tìm thấy tài khoản phù hợp.' : 'Chưa có tài khoản GitHub nào.'}
          </p>
        )}
      </div>
    </section>
  );
}
