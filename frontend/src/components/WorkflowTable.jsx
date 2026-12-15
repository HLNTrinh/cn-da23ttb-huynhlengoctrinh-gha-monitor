import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import RunStatus from './RunStatus.jsx';
import StatusBadge from './StatusBadge.jsx';
import { getRun } from '../services/workflowApi.js';

function formatDate(value) {
  return value ? new Date(value).toLocaleString('vi-VN') : '—';
}

function formatDuration(start, end) {
  if (!start || !end) return '—';
  const diffMs = Math.max(0, new Date(end) - new Date(start));
  const totalSeconds = Math.round(diffMs / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${mins}m ${secs}s`;
}

export default function WorkflowTable({ runs = [] }) {
  const navigate = useNavigate();
  const [activeModalId, setActiveModalId] = useState(null);
  const [runDetails, setRunDetails] = useState(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  if (!runs.length) return <div className="empty-state">Chưa có lượt chạy quy trình nào.</div>;

  const handleRowClick = (runId) => {
    navigate(`/runs/${runId}`);
  };

  const handleOpenInfoModal = (e, runId) => {
    e.stopPropagation();
    setActiveModalId(runId);
    setLoadingDetails(true);
    getRun(runId)
      .then(setRunDetails)
      .catch(() => {})
      .finally(() => setLoadingDetails(false));
  };

  const handleCloseModal = () => {
    setActiveModalId(null);
    setRunDetails(null);
  };

  return (
    <>
      <div className="table-wrap">
        <table className="workflow-table-interactive">
          <thead>
            <tr>
              <th>Quy trình / Tác vụ</th>
              <th>Kho lưu trữ</th>
              <th>Nhánh</th>
              <th>Trạng thái</th>
              <th>Thời gian tạo</th>
              <th style={{ textAlign: 'right' }}>Chi tiết</th>
            </tr>
          </thead>
          <tbody>
            {runs.map((run) => (
              <tr
                key={run._id}
                onClick={() => handleRowClick(run._id)}
                className="table-row-clickable"
                title="Bấm để xem chi tiết lượt chạy và các tác vụ"
              >
                <td>
                  <Link
                    to={`/runs/${run._id}`}
                    className="primary-link font-medium"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {run.name || run.workflow?.name || `Lượt chạy #${run.runNumber}`}
                  </Link>
                  <span className="muted block text-sm">#{run.runNumber} · {run.event}</span>
                </td>
                <td>{run.repository?.fullName ?? '—'}</td>
                <td><code>{run.branch || '—'}</code></td>
                <td><RunStatus run={run} /></td>
                <td>{formatDate(run.createdAt)}</td>
                <td style={{ textAlign: 'right' }}>
                  <button
                    type="button"
                    className="button secondary button-sm"
                    onClick={(e) => handleOpenInfoModal(e, run._id)}
                    title="Xem nhanh các tác vụ trong lượt chạy"
                  >
                    Xem tác vụ 
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Task Quick-View Modal */}
      {activeModalId && (
        <div className="modal-backdrop" onClick={handleCloseModal}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <div>
                <h3>Thông tin lượt chạy quy trình #{runDetails?.runNumber || ''}</h3>
                <p className="muted text-sm">{runDetails?.name || 'Chi tiết các tác vụ thực thi'}</p>
              </div>
              <button type="button" className="modal-close-btn" onClick={handleCloseModal} aria-label="Đóng">
                ✕
              </button>
            </div>

            <div className="modal-body">
              {loadingDetails ? (
                <div className="empty-state">Đang tải thông tin các tác vụ...</div>
              ) : runDetails ? (
                <div className="modal-run-info">
                  <div className="modal-summary-grid">
                    <div>
                      <span className="modal-label">Trạng thái</span>
                      <StatusBadge status={runDetails.status} conclusion={runDetails.conclusion} />
                    </div>
                    <div>
                      <span className="modal-label">Kho lưu trữ</span>
                      <strong>{runDetails.repository?.fullName || '—'}</strong>
                    </div>
                    <div>
                      <span className="modal-label">Nhánh</span>
                      <code>{runDetails.branch || '—'}</code>
                    </div>
                    <div>
                      <span className="modal-label">Người chạy</span>
                      <span>{runDetails.actor || '—'}</span>
                    </div>
                  </div>

                  <h4 className="modal-section-title">Danh sách Jobs & Tác vụ ({runDetails.jobs?.length || 0} jobs)</h4>
                  {runDetails.jobs?.length ? (
                    <div className="modal-job-list">
                      {runDetails.jobs.map((job) => (
                        <div key={job._id} className="modal-job-item">
                          <div className="modal-job-head">
                            <strong>{job.name}</strong>
                            <StatusBadge status={job.status} conclusion={job.conclusion} />
                          </div>
                          <div className="modal-step-list">
                            {job.steps?.map((step) => (
                              <div key={step._id} className="modal-step-row">
                                <span className={`step-indicator step-${step.conclusion || step.status}`} />
                                <span className="modal-step-name">#{step.number} {step.name}</span>
                                <span className="muted text-sm">
                                  {formatDuration(step.startedAt, step.completedAt)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="empty-state">Không có tác vụ nào trong lượt chạy này.</div>
                  )}
                </div>
              ) : (
                <div className="empty-state">Không thể lấy thông tin tác vụ.</div>
              )}
            </div>

            <div className="modal-footer">
              <Link
                to={`/runs/${activeModalId}`}
                className="button primary button-sm"
                onClick={handleCloseModal}
              >
                Mở trang chi tiết đầy đủ →
              </Link>
              <button type="button" className="button secondary button-sm" onClick={handleCloseModal}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
