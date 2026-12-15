import { useMemo } from 'react';
import {
  Bar,
  BarChart as RechartsBarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart as RechartsLineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart as RechartsRadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

const palette = ['#2563eb', '#f97316', '#7c3aed', '#64748b', '#0891b2', '#a855f7'];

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

export function CommitRadarChart({ data, loading = false, compare = false, onCompareChange }) {
  const chartData = useMemo(() => (data?.axes || []).map((axis) => ({
    axis: axis.label,
    axisKey: axis.key,
    formula: axis.formula,
    rawCurrent: data.series?.map((item) => item.current) ?? [],
    ...(data.series || []).reduce((result, item, index) => {
      result[`repo${index}`] = item.current?.score?.[axis.key] ?? 0;
      result[`previous${index}`] = item.previous?.score?.[axis.key] ?? 0;
      return result;
    }, {})
  })), [data]);
  const average = data?.series?.length
    ? Math.round(data.series.reduce((sum, item) => sum + (item.current?.total ?? 0), 0) / data.series.length)
    : 0;
  return (
    <section className="panel commit-chart-panel commit-radar-panel" aria-label="Nhịp độ phát triển">
      <div className="panel-heading">
        <div><h2>Nhịp độ phát triển</h2><p className="muted">Điểm tổng thể chuẩn hóa từ 0 đến 100.</p></div>
        <label className="commit-compare-toggle"><input type="checkbox" checked={compare} onChange={(event) => onCompareChange(event.target.checked)} />So với kỳ trước</label>
      </div>
      {loading ? <div className="commit-chart-skeleton" /> : !chartData.length ? (
        <div className="empty-state">Không có commit trong khoảng thời gian này.</div>
      ) : (
        <div className="commit-radar-wrap">
          <div className="commit-radar-score">{average}<small>điểm</small></div>
          <div className="commit-chart-svg">
            <ResponsiveContainer width="100%" height={360}>
              <RechartsRadarChart data={chartData} outerRadius="70%">
                <PolarGrid />
                <PolarAngleAxis dataKey="axis" tick={{ fill: '#52647d', fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tickCount={6} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip formatter={(value, name, item) => {
                  const seriesIndex = Number(String(item.dataKey).replace('repo', '').replace('previous', '')) || 0;
                  const raw = item.dataKey.startsWith('previous')
                    ? data.series?.[seriesIndex]?.previous
                    : data.series?.[seriesIndex]?.current;
                  const axisKey = item.payload.axisKey;
                  const actual = axisKey === 'frequency'
                    ? `${(raw?.total ?? 0) / Math.max(1, raw?.days ?? 1)} commit/ngày`
                    : axisKey === 'regularity'
                      ? `${raw?.activeDays ?? 0}/${raw?.days ?? 0} ngày có commit`
                      : axisKey === 'ciCoverage'
                        ? `${raw?.linked ?? 0}/${raw?.total ?? 0} commit có CI`
                        : axisKey === 'buildSuccess'
                          ? `${raw?.successful ?? 0}/${raw?.linked ?? 0} lượt CI thành công`
                          : `${Math.round(raw?.averageLatencySeconds ?? 0)} giây trung bình`;
                  return [`${value}/100 · ${actual} · ${item.payload.formula}`, name];
                }} />
                {(data.series || []).slice(0, 3).map((item, index) => (
                  <Radar key={item.repository} name={item.repository} dataKey={`repo${index}`} stroke={palette[index]} fill={palette[index]} fillOpacity={0.18} strokeWidth={2} dot />
                ))}
                {compare && (data.series || []).slice(0, 3).map((item, index) => (
                  <Radar key={`previous-${item.repository}`} name={`${item.repository} · kỳ trước`} dataKey={`previous${index}`} stroke={palette[index]} fill={palette[index]} fillOpacity={0.04} strokeDasharray="5 4" strokeWidth={1.5} />
                ))}
                <Legend />
              </RechartsRadarChart>
            </ResponsiveContainer>
          </div>
        </div>
      )}
    </section>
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
