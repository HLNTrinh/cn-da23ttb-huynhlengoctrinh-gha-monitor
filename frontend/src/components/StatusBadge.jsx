const statusTranslations = {
  success: 'Thành công',
  failure: 'Thất bại',
  in_progress: 'Đang chạy',
  queued: 'Đang chờ',
  completed: 'Hoàn tất',
  cancelled: 'Đã hủy',
  skipped: 'Đã bỏ qua',
  timed_out: 'Hết thời gian',
  action_required: 'Cần xử lý',
  neutral: 'Trung tính',
  stale: 'Không khả dụng',
  startup_failure: 'Lỗi khởi động',
  waiting: 'Đang chờ',
  pending: 'Chờ xử lý',
  active: 'Hoạt động',
  disabled: 'Đã khóa'
};

export default function StatusBadge({ status, conclusion }) {
  const value = conclusion || status || 'unknown';
  const label = statusTranslations[value] || value.replaceAll('_', ' ');
  return <span className={`badge badge-${value}`}>{label}</span>;
}
