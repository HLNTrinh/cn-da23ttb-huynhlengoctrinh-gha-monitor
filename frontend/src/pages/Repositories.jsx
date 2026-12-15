import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState, Loading } from '../components/PageState.jsx';
import { getRepositories, syncAll } from '../services/repositoryApi.js';

export default function Repositories() {
  const [repositories, setRepositories] = useState(null);
  const [error, setError] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const load = () => getRepositories().then(setRepositories).catch((cause) => setError(cause.message));
  useEffect(() => { load(); }, []);
  async function handleSyncAll() {
    setSyncing(true);
    setError('');
    setSyncMessage('');
    try {
      await syncAll();
      await load();
      setSyncMessage('Đã đồng bộ dữ liệu repository từ GitHub.');
    } catch (cause) {
      setError(cause.message);
    } finally {
      setSyncing(false);
    }
  }
  if (!repositories && !error) return <Loading />;
  return <>
    <section className="page-actions">
      <div>
        <p className="muted">Chỉ hiển thị các kho lưu trữ có quy trình GitHub Actions.</p>
      </div>
      <button
        type="button"
        className="button primary"
        onClick={handleSyncAll}
        disabled={syncing}
      >
        {syncing ? 'Đang đồng bộ...' : 'Đồng bộ từ GitHub'}
      </button>
    </section>
    {syncMessage && <div className="notice admin-success" role="status">{syncMessage}</div>}
    {error && <ErrorState message={error} />}
    <section className="repo-grid">
      {repositories?.map((repo) => (
        <article className="repo-card" key={repo._id}>
          <div className="repo-top">
            <span className={`visibility ${repo.isPrivate ? 'private' : ''}`}>
              {repo.isPrivate ? 'Riêng tư' : 'Công khai'}
            </span>
          </div>
          <Link className="repo-name" to={`/repositories/${encodeURIComponent(repo.fullName)}`}>
            {repo.fullName}
          </Link>
          <p className="muted repo-description">{repo.description || 'Chưa có mô tả kho lưu trữ.'}</p>
          <div className="repo-foot">
            <span>Nhánh: {repo.defaultBranch}</span>
            <span>{repo.lastSyncedAt ? `Đồng bộ ${new Date(repo.lastSyncedAt).toLocaleDateString('vi-VN')}` : 'Chưa đồng bộ'}</span>
          </div>
        </article>
      ))}
    </section>
    {repositories?.length === 0 && (
      <div className="empty-state">
        Chưa có kho lưu trữ nào có quy trình GitHub Actions.
      </div>
    )}
  </>;
}
