import {
  Bar,
  BarChart as RechartsBarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart as RechartsLineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

function ChartFrame({ title, description, children, loading, empty }) {
  return (
    <section className="panel commit-chart-panel" aria-label={title}>
      <div className="panel-heading">
        <div><h2>{title}</h2><p className="muted">{description}</p></div>
      </div>
      {loading ? <div className="commit-chart-skeleton" aria-label={`Đang tải ${title}`} /> : empty ? (
        <div className="empty-state">Không có commit trong khoảng thời gian này.</div>
      ) : children}
    </section>
  );
}

export function CommitBarChart({ data = [], onDayClick, loading = false }) {
  return (
    <ChartFrame title="Commit theo ngày" description="Số lượt commit mỗi ngày; ngày trống được hiển thị bằng 0." loading={loading} empty={!data.length}>
      <div className="commit-chart-svg">
        <ResponsiveContainer width="100%" height={280}>
          <RechartsBarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 10 }}>
            <CartesianGrid stroke="#edf2f7" strokeDasharray="3 3" />
            <XAxis dataKey="_id" tick={{ fontSize: 11, fill: '#64748b' }} minTickGap={18} />
            <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748b' }} />
            <Tooltip />
            <Bar dataKey="commits" name="Commit" fill="#2563eb" radius={[4, 4, 0, 0]} onClick={(item) => onDayClick?.(item._id)} cursor="pointer" />
          </RechartsBarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

export function CommitRepoChart({ data = [], onRepoClick, loading = false }) {
  return (
    <ChartFrame title="Commit theo kho lưu trữ" description="Các repository có nhiều commit nhất trong bộ lọc hiện tại." loading={loading} empty={!data.length}>
      <div className="commit-chart-svg">
        <ResponsiveContainer width="100%" height={280}>
          <RechartsBarChart data={data} layout="vertical" margin={{ top: 10, right: 20, left: 100, bottom: 8 }}>
            <CartesianGrid stroke="#edf2f7" strokeDasharray="3 3" />
            <XAxis type="number" allowDecimals={false} />
            <YAxis type="category" dataKey="name" width={95} tick={{ fontSize: 11, fill: '#52647d' }} />
            <Tooltip />
            <Bar dataKey="commits" name="Commit" fill="#2563eb" radius={[0, 4, 4, 0]} onClick={(item) => onRepoClick?.(item.name)} cursor="pointer" />
          </RechartsBarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

export function CommitStackedBarChart({ data = [], loading = false }) {
  return (
    <ChartFrame title="Kết quả quy trình theo ngày" description="Trạng thái CI liên kết với commit." loading={loading} empty={!data.length}>
      <div className="commit-chart-svg">
        <ResponsiveContainer width="100%" height={280}>
          <RechartsBarChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 10 }}>
            <CartesianGrid stroke="#edf2f7" strokeDasharray="3 3" />
            <XAxis dataKey="_id" tick={{ fontSize: 11, fill: '#64748b' }} minTickGap={18} />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Legend />
            <Bar dataKey="success" name="Thành công" stackId="ci" fill="#2563eb" />
            <Bar dataKey="failure" name="Thất bại" stackId="ci" fill="#f97316" />
            <Bar dataKey="running" name="Đang chạy" stackId="ci" fill="#7c3aed" />
            <Bar dataKey="unlinked" name="Chưa có lượt chạy" stackId="ci" fill="#94a3b8" />
          </RechartsBarChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

export function CommitLineChart({ data = [], loading = false }) {
  return (
    <ChartFrame title="Thời gian phản hồi CI" description="Thời gian từ commit đến khi workflow hoàn tất, theo ngày." loading={loading} empty={!data.length}>
      <div className="commit-chart-svg">
        <ResponsiveContainer width="100%" height={280}>
          <RechartsLineChart data={data} margin={{ top: 10, right: 12, left: -12, bottom: 10 }}>
            <CartesianGrid stroke="#edf2f7" strokeDasharray="3 3" />
            <XAxis dataKey="_id" tick={{ fontSize: 11, fill: '#64748b' }} minTickGap={18} />
            <YAxis tick={{ fontSize: 11, fill: '#64748b' }} />
            <Tooltip formatter={(value) => [`${Math.round(value)} giây`]} />
            <Legend />
            <Line type="monotone" dataKey="averageSeconds" name="Trung bình (giây)" stroke="#2563eb" strokeWidth={2} dot={false} />
            <Line type="monotone" dataKey="p95Seconds" name="P95 (giây)" stroke="#f97316" strokeWidth={2} dot={false} />
          </RechartsLineChart>
        </ResponsiveContainer>
      </div>
    </ChartFrame>
  );
}

export function CommitSparkline({ points = [] }) {
  const max = Math.max(1, ...points.map((point) => point.commits || 0));
  return (
    <div className="commit-sparkline" aria-label="Xu hướng commit 14 ngày">
      {points.slice(-14).map((point) => (
        <span key={point._id} title={`${point._id}: ${point.commits} commit`} style={{ height: `${Math.max(3, ((point.commits || 0) / max) * 28)}px` }} />
      ))}
    </div>
  );
}
