import { updateAdminAccount } from '../../../services/adminApi.js';

export default function PermissionsSection({ accounts, busy, perform }) {
  return (
    <section className="panel admin-panel">
      <div className="panel-heading">
        <div>
          <h2>Phân quyền</h2>
          <p className="muted">Quản lý quyền truy cập của từng tài khoản GitHub.</p>
        </div>
      </div>

      <div className="admin-list">
        {accounts.map((account) => (
          <div className="admin-list-row" key={account._id}>
            <div>
              <strong>{account.name || account.githubLogin}</strong>
              <span className="muted text-sm">@{account.githubLogin}</span>
            </div>
            <label style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <span className="muted text-sm">Vai trò</span>
              <select
                className="select"
                aria-label={`Vai trò của ${account.githubLogin}`}
                value={account.role}
                disabled={busy || !account.active}
                onChange={(event) => {
                  const role = event.target.value;
                  if (role !== account.role) {
                    perform(
                      () => updateAdminAccount(account._id, { role }),
                      `Đã cập nhật quyền của @${account.githubLogin}.`
                    );
                  }
                }}
              >
                <option value="viewer">Người xem</option>
                <option value="admin">Quản trị viên</option>
              </select>
            </label>
            {!account.active && <span className="admin-state disabled">Đã khóa</span>}
          </div>
        ))}
        {!accounts.length && (
          <p className="admin-empty">Chưa có tài khoản để phân quyền.</p>
        )}
      </div>
    </section>
  );
}
