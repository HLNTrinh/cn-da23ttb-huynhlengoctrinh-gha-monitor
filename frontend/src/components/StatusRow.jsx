const statusLabels = {
  ok: 'Hoạt động',
  warning: 'Có vấn đề',
  unknown: 'Không xác định'
};

function formatTime(value) {
  if (!value) return 'Chưa ghi nhận';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Chưa ghi nhận';
  return new Intl.DateTimeFormat('vi-VN', {
    dateStyle: 'medium',
    timeStyle: 'short'
  }).format(date);
}

export default function StatusRow({ label, status = 'unknown', detail, checkedAt, occurredAt }) {
  const safeStatus = statusLabels[status] ? status : 'unknown';

  return (
    <div className={`system-status-row status-${safeStatus}`}>
      <span className="system-status-dot" aria-hidden="true" />
      <div className="system-status-copy">
        <strong>{label}</strong>
        <span>{detail || statusLabels[safeStatus]}</span>
        <small>Lần kiểm tra cuối: {formatTime(checkedAt)}</small>
        {occurredAt && <small>Lần đồng bộ: {formatTime(occurredAt)}</small>}
      </div>
      <span className="system-status-label">{statusLabels[safeStatus]}</span>
    </div>
  );
}
