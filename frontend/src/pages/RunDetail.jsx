import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ErrorState, Loading } from '../components/PageState.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { getRun } from '../services/workflowApi.js';

function formatDuration(start, end) {
  if (!start || !end) return '—';
  const diffMs = Math.max(0, new Date(end) - new Date(start));
  const totalSeconds = Math.round(diffMs / 1000);
  if (totalSeconds < 60) return `${totalSeconds} giây`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins} phút ${secs}s`;
}

function formatTime(val) {
  if (!val) return '—';
  return new Date(val).toLocaleString('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  });
}

export default function RunDetail() {
  const { id } = useParams();
  const [run, setRun] = useState(null);
  const [error, setError] = useState('');
  const [expandedSteps, setExpandedSteps] = useState({});

  useEffect(() => {
    getRun(id).then(setRun).catch((cause) => setError(cause.message));
  }, [id]);

  if (!run && !error) return <Loading />;
  if (error) return <ErrorState message={error} />;

  const toggleStep = (stepId) => {
    setExpandedSteps((prev) => ({
      ...prev,
      [stepId]: !prev[stepId]
    }));
  };

  const toggleAllInJob = (job) => {
    const allExpanded = job.steps.every((s) => expandedSteps[s._id]);
    setExpandedSteps((prev) => {
      const next = { ...prev };
      job.steps.forEach((s) => {
        next[s._id] = !allExpanded;
      });
      return next;
    });
  };

  return (
    <>
      <section className="detail-hero">
        <div>
          <Link className="text-link" to="/runs">← Lượt chạy quy trình</Link>
          <h2>{run.name || `Lượt chạy #${run.runNumber}`}</h2>
          <p className="muted">{run.repository?.fullName} · {run.branch} · {run.commitSha?.slice(0, 8)}</p>
        </div>
        <a className="button secondary" href={run.htmlUrl} target="_blank" rel="noreferrer">
          Mở trên GitHub ↗
        </a>
      </section>

      <section className="inline-stats">
        <span><StatusBadge status={run.status} conclusion={run.conclusion} /></span>
        <span>Sự kiện kích hoạt: <strong>{run.event}</strong></span>
        <span>Người chạy: <strong>{run.actor || '—'}</strong></span>
        <span>Bắt đầu lúc: <strong>{run.startedAt ? new Date(run.startedAt).toLocaleString('vi-VN') : '—'}</strong></span>
        {run.completedAt && (
          <span>Thời lượng: <strong>{formatDuration(run.startedAt, run.completedAt)}</strong></span>
        )}
      </section>

      <section className="panel">
        <div className="panel-heading">
          <div>
            <h2>Các tác vụ thực thi (Jobs & Steps)</h2>
            <p className="muted">Bấm vào bất kỳ tác vụ nào bên dưới để hiển thị chi tiết thông tin thực thi</p>
          </div>
        </div>

        {run.jobs.length ? (
          <div className="job-list">
            {run.jobs.map((job) => {
              const allExpanded = job.steps.length > 0 && job.steps.every((s) => expandedSteps[s._id]);
              return (
                <article className="job-card" key={job._id}>
                  <div className="job-heading">
                    <div className="job-head-left">
                      <strong>{job.name}</strong>
                      {job.runnerName && <span className="job-runner-badge">Máy chủ: {job.runnerName}</span>}
                    </div>
                    <div className="job-head-right">
                      {job.startedAt && job.completedAt && (
                        <span className="job-duration">{formatDuration(job.startedAt, job.completedAt)}</span>
                      )}
                      <StatusBadge status={job.status} conclusion={job.conclusion} />
                      {job.steps.length > 0 && (
                        <button
                          type="button"
                          className="button-text-sm"
                          onClick={() => toggleAllInJob(job)}
                        >
                          {allExpanded ? 'Thu gọn tất cả' : 'Mở rộng tất cả'}
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="step-list">
                    {job.steps.map((step) => {
                      const isExpanded = !!expandedSteps[step._id];
                      return (
                        <div key={step._id} className={`step-wrapper ${isExpanded ? 'is-expanded' : ''}`}>
                          <div
                            className="step-row interactive"
                            onClick={() => toggleStep(step._id)}
                            role="button"
                            tabIndex={0}
                            title="Bấm để hiển thị chi tiết tác vụ này"
                          >
                            <span className={`step-indicator step-${step.conclusion || step.status}`} />
                            <span className="step-name">
                              <span className="step-num">#{step.number}</span> {step.name}
                            </span>
                            <span className="muted step-time">
                              {formatDuration(step.startedAt, step.completedAt) || (step.completedAt ? new Date(step.completedAt).toLocaleTimeString('vi-VN') : step.status)}
                            </span>
                            <span className={`step-chevron ${isExpanded ? 'open' : ''}`}>
                              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                                <polyline points="6 9 12 15 18 9" />
                              </svg>
                            </span>
                          </div>

                          {isExpanded && (
                            <div className="task-detail-card">
                              <div className="task-detail-head">
                                <span className="task-detail-title">
                                  Thông tin chi tiết tác vụ #{step.number}: {step.name}
                                </span>
                                <StatusBadge status={step.status} conclusion={step.conclusion} />
                              </div>

                              <div className="task-detail-grid">
                                <div className="task-detail-item">
                                  <span className="task-detail-label">Thời lượng</span>
                                  <span className="task-detail-val font-semibold">
                                    {formatDuration(step.startedAt, step.completedAt)}
                                  </span>
                                </div>
                                <div className="task-detail-item">
                                  <span className="task-detail-label">Bắt đầu lúc</span>
                                  <span className="task-detail-val">{formatTime(step.startedAt)}</span>
                                </div>
                                <div className="task-detail-item">
                                  <span className="task-detail-label">Hoàn thành lúc</span>
                                  <span className="task-detail-val">{formatTime(step.completedAt)}</span>
                                </div>
                                <div className="task-detail-item">
                                  <span className="task-detail-label">Thuộc Job</span>
                                  <span className="task-detail-val">{job.name}</span>
                                </div>
                                <div className="task-detail-item">
                                  <span className="task-detail-label">Máy chủ thực thi</span>
                                  <span className="task-detail-val">
                                    {job.runnerName || job.runnerGroupName || 'Máy chủ GitHub (GitHub-hosted)'}
                                  </span>
                                </div>
                                <div className="task-detail-item">
                                  <span className="task-detail-label">Trạng thái thực thi</span>
                                  <span className="task-detail-val">
                                    <StatusBadge status={step.status} conclusion={step.conclusion} />
                                  </span>
                                </div>
                              </div>

                              {job.htmlUrl && (
                                <div className="task-detail-foot">
                                  <a
                                    href={job.htmlUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="button secondary button-sm"
                                    onClick={(e) => e.stopPropagation()}
                                  >
                                    Xem nhật ký (log) trên GitHub ↗
                                  </a>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty-state">Lượt chạy này chưa có dữ liệu tác vụ.</div>
        )}
      </section>
    </>
  );
}
