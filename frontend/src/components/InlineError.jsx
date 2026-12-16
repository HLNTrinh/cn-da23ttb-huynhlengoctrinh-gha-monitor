export default function InlineError({ message, onRetry, onClose }) {
  if (!message) return null;

  return (
    <div className="settings-inline-error" role="alert">
      <p>{message}</p>
      <div className="settings-inline-error-actions">
        {onRetry && (
          <button type="button" className="button secondary button-sm" onClick={onRetry}>
            Thử lại
          </button>
        )}
        {onClose && (
          <button
            type="button"
            className="settings-error-close"
            aria-label="Đóng thông báo lỗi"
            onClick={onClose}
          >
            Đóng
          </button>
        )}
      </div>
    </div>
  );
}
