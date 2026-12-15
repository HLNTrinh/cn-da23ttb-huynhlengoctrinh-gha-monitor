import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorState, Loading } from '../components/PageState.jsx';
import WorkflowTable from '../components/WorkflowTable.jsx';
import { getRepository } from '../services/repositoryApi.js';
import { getRuns, getWorkflows } from '../services/workflowApi.js';
import RadarHealthChart from '../components/RadarHealthChart.jsx';
import { getRadarStatistics } from '../services/statisticsApi.js';

export default function RepositoryDetail() {
  const { fullName } = useParams();
  const [data, setData] = useState(null);
  const [workflows, setWorkflows] = useState([]);
  const [runs, setRuns] = useState([]);
  const [error, setError] = useState('');
  const [radarData, setRadarData] = useState({ axes: [], series: [] });
  const [loadingRadar, setLoadingRadar] = useState(true);
  async function load() {
    const repo = await getRepository(fullName);
    const now = new Date();
    const from = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    const [workflowData, runData, radar] = await Promise.all([
      getWorkflows(repo._id),
      getRuns(`repository=${repo._id}&limit=10`),
      getRadarStatistics({
        repoId: repo._id,
        from: from.toISOString(),
        to: now.toISOString()
      })
    ]);
    setData(repo);
    setWorkflows(workflowData);
    setRuns(runData.items);
    setRadarData(radar);
    setLoadingRadar(false);
  }
  useEffect(() => { load().catch((cause) => setError(cause.message)); }, [fullName]);
  if (!data && !error) return <Loading />;
  if (error && !data) return <ErrorState message={error} />;
  return <>
    <section className="detail-hero">
      <div>
        <Link className="text-link" to="/repositories">← Danh sách kho lưu trữ</Link>
        <h2>{data.fullName}</h2>
        <p className="muted">{data.description || 'Không có mô tả'}</p>
      </div>
    </section>
    {error && <ErrorState message={error} />}
    <div className="inline-stats">
      <span><strong>{workflows.length}</strong> quy trình</span>
      <span><strong>{data.runCount}</strong> lượt chạy</span>
      <a href={data.htmlUrl} target="_blank" rel="noreferrer">Mở trên GitHub ↗</a>
    </div>
    <RadarHealthChart
      axes={radarData.axes}
      series={radarData.series}
      loading={loadingRadar}
      title="Sức khỏe repository"
      description="So sánh tối đa các workflow trong kho lưu trữ trong 30 ngày."
    />
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Danh sách quy trình</h2>
        </div>
      </div>
      {workflows.length ? (
        <div className="workflow-list">
          {workflows.map((workflow) => (
            <Link key={workflow._id} to={`/workflows/${workflow._id}`}>
              <span>{workflow.name}</span>
              <code>{workflow.path}</code>
              <span className="badge badge-success">{workflow.state === 'active' ? 'Đang hoạt động' : workflow.state}</span>
            </Link>
          ))}
        </div>
      ) : (
        <div className="empty-state">Chưa có quy trình nào được ghi nhận.</div>
      )}
    </section>
    <section className="panel">
      <div className="panel-heading">
        <div>
          <h2>Các lượt chạy gần đây</h2>
        </div>
      </div>
      <WorkflowTable runs={runs} />
    </section>
  </>;
}
