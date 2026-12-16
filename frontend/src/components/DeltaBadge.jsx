export default function DeltaBadge({ current = 0, previous = 0, hasComparison = true }) {
  if (!hasComparison) {
    return <span className="admin-trend neutral">Chưa có dữ liệu so sánh</span>;
  }

  const delta = current - previous;

  if (delta === 0) {
    return <span className="admin-trend neutral">Không thay đổi</span>;
  }

  if (previous === 0 && current > 0) {
    return <span className="admin-trend up"><span aria-hidden="true">↑</span> Mới (+{current})</span>;
  }

  if (delta > 0) {
    return <span className="admin-trend up"><span aria-hidden="true">↑</span> +{delta} so với kỳ trước</span>;
  }

  return <span className="admin-trend down"><span aria-hidden="true">↓</span> {delta} so với kỳ trước</span>;
}
