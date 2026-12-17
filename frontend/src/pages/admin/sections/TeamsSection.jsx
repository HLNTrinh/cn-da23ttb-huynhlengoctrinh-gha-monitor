import { useEffect, useState } from 'react';
import {
  addTeam,
  deleteTeam,
  getTeamProgress,
  getTeams,
  updateTeam
} from '../../../services/adminApi.js';
import { formatExactDate, getRelativeTime } from '../adminFormat.js';

export default function TeamsSection({ busy, perform }) {
  const [teams, setTeams] = useState([]);
  const [users, setUsers] = useState([]);
  const [progress, setProgress] = useState([]);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [memberIds, setMemberIds] = useState([]);
  const [editingId, setEditingId] = useState('');
  const [loading, setLoading] = useState(true);

  async function loadTeams() {
    const [teamData, progressData] = await Promise.all([getTeams(), getTeamProgress()]);
    setTeams(teamData.teams || []);
    setUsers(teamData.users || []);
    setProgress(progressData.teams || []);
  }

  useEffect(() => {
    let active = true;
    loadTeams()
      .finally(() => { if (active) setLoading(false); })
      .catch(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, []);

  function resetForm() {
    setEditingId('');
    setName('');
    setDescription('');
    setMemberIds([]);
  }

  function editTeam(team) {
    setEditingId(team._id);
    setName(team.name);
    setDescription(team.description || '');
    setMemberIds(team.members.map((member) => member._id));
  }

  function toggleMember(id) {
    setMemberIds((current) =>
      current.includes(id) ? current.filter((item) => item !== id) : [...current, id]
    );
  }

  async function submitTeam(event) {
    event.preventDefault();
    await perform(
      async () => {
        if (editingId) {
          await updateTeam(editingId, { name, description, memberIds });
        } else {
          await addTeam({ name, description, memberIds });
        }
        await loadTeams();
        resetForm();
      },
      editingId ? 'Cập nhật nhóm thành công.' : 'Tạo nhóm thành công.'
    );
  }

  function removeTeam(team) {
    if (!window.confirm(`Xóa nhóm "${team.name}"?`)) return;
    perform(async () => {
      await deleteTeam(team._id);
      await loadTeams();
      if (editingId === team._id) resetForm();
    }, 'Đã xóa nhóm.');
  }

  const progressById = new Map(progress.map((team) => [team._id, team]));

  return (
    <section className="panel admin-panel">
      <div className="panel-heading">
        <div>
          <h2>Nhóm và thành viên</h2>
          <p className="muted">Quản lý team và đánh giá hoạt động đóng góp trong 30 ngày gần nhất.</p>
        </div>
      </div>

      {loading ? (
        <div className="admin-chart-empty">Đang tải dữ liệu nhóm...</div>
      ) : (
        <div className="admin-two-column" style={{ padding: '0 24px 24px' }}>
          <form className="panel" onSubmit={submitTeam} style={{ padding: '18px' }}>
            <h3 style={{ marginTop: 0 }}>{editingId ? 'Cập nhật nhóm' : 'Tạo nhóm mới'}</h3>
            <label className="settings-field">
              <span>Tên nhóm</span>
              <input className="select" value={name} onChange={(event) => setName(event.target.value)} required />
            </label>
            <label className="settings-field">
              <span>Mô tả</span>
              <textarea className="select" value={description} onChange={(event) => setDescription(event.target.value)} rows={3} />
            </label>
            <fieldset style={{ border: 0, padding: 0, margin: '14px 0' }}>
              <legend>Thành viên</legend>
              {users.length === 0 ? (
                <p className="muted">Chưa có tài khoản GitHub hoạt động.</p>
              ) : users.map((user) => (
                <label key={user._id} style={{ display: 'flex', gap: '8px', alignItems: 'center', margin: '8px 0' }}>
                  <input
                    type="checkbox"
                    checked={memberIds.includes(user._id)}
                    onChange={() => toggleMember(user._id)}
                  />
                  <span>{user.name || user.githubLogin}</span>
                  <code className="muted">@{user.githubLogin}</code>
                </label>
              ))}
            </fieldset>
            <div style={{ display: 'flex', gap: '10px' }}>
              <button type="submit" className="button primary" disabled={busy || !name.trim()}>
                {editingId ? 'Lưu thay đổi' : 'Tạo nhóm'}
              </button>
              {editingId && (
                <button type="button" className="button secondary" onClick={resetForm}>Hủy</button>
              )}
            </div>
          </form>

          <div>
            {teams.length === 0 ? (
              <div className="admin-chart-empty">Chưa có nhóm nào.</div>
            ) : teams.map((team) => {
              const stats = progressById.get(team._id);
              return (
                <article className="panel" key={team._id} style={{ padding: '18px', marginBottom: '12px' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', gap: '12px' }}>
                    <div>
                      <h3 style={{ margin: '0 0 4px' }}>{team.name}</h3>
                      <p className="muted" style={{ margin: 0 }}>{team.description || 'Chưa có mô tả'}</p>
                    </div>
                    <div style={{ display: 'flex', gap: '8px', height: 'fit-content' }}>
                      <button type="button" className="button secondary button-sm" onClick={() => editTeam(team)}>Sửa</button>
                      <button type="button" className="button danger button-sm" onClick={() => removeTeam(team)}>Xóa</button>
                    </div>
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '10px', margin: '14px 0' }}>
                    <div><strong>{stats?.memberCount ?? team.members.length}</strong><div className="muted">thành viên</div></div>
                    <div><strong>{stats?.commits30d ?? 0}</strong><div className="muted">commit / 30 ngày</div></div>
                    <div><strong>{stats?.repositories30d ?? 0}</strong><div className="muted">repository hoạt động</div></div>
                  </div>
                  {stats?.members?.length ? (
                    stats.members.map((member) => (
                      <div key={member._id} style={{ display: 'grid', gridTemplateColumns: '1fr 100px 120px', gap: '10px', borderTop: '1px solid #eef0f4', padding: '10px 0', alignItems: 'center' }}>
                        <div>
                          <strong>{member.name || member.githubLogin}</strong>
                          <div className="muted">@{member.githubLogin}</div>
                        </div>
                        <div><strong>{member.commits30d}</strong><small className="muted"> commit</small></div>
                        <small className="muted" title={member.lastCommitAt ? formatExactDate(member.lastCommitAt) : ''}>
                          {member.lastCommitAt ? getRelativeTime(member.lastCommitAt) : 'Chưa có commit'}
                        </small>
                      </div>
                    ))
                  ) : (
                    <p className="muted">Chưa gán thành viên.</p>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      )}
    </section>
  );
}
