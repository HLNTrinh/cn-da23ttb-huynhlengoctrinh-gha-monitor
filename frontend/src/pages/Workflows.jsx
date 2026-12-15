import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ErrorState, Loading } from '../components/PageState.jsx';
import { getWorkflows } from '../services/workflowApi.js';

export default function Workflows() {
  const [workflows, setWorkflows] = useState(null);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  async function load() {
    setWorkflows(await getWorkflows());
  }
  useEffect(() => { load().catch((cause) => setError(cause.message)); }, []);
  if (!workflows && !error) return <Loading />;
  const filteredWorkflows = workflows?.filter((workflow) => {
    const text = `${workflow.name} ${workflow.path} ${workflow.repository?.fullName}`.toLowerCase();
    return text.includes(search.trim().toLowerCase());
  });
  return <>
    {error && <ErrorState message={error} />}
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Tất cả quy trình</h2>
          <p className="muted">{filteredWorkflows?.length ?? 0} / {workflows?.length ?? 0} quy trình</p>
        </div>
        <div className="workflow-tools">
          <input
            className="select"
            type="search"
            aria-label="Tìm quy trình"
            placeholder="Tìm quy trình hoặc kho lưu trữ..."
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
      </div>
      {filteredWorkflows?.length ? (
        <div className="workflow-list">
          {filteredWorkflows.map((workflow) => (
            <Link key={workflow._id} to={`/workflows/${workflow._id}`}>
              <span className="workflow-name">{workflow.name}</span>
              <span className="muted">{workflow.repository?.fullName}</span>
              <code>{workflow.path}</code>
              <span className={`badge badge-${workflow.state}`}>
                {workflow.state === 'active' ? 'Đang hoạt động' : workflow.state}
              </span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty-state">
          {workflows?.length ? 'Không tìm thấy quy trình phù hợp.' : 'Chưa có quy trình GitHub Actions nào.'}
        </div>
      )}
    </section>
  </>;
}
