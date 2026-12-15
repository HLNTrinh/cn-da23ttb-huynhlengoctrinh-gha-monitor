import { useMemo, useRef } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Bar,
  BarChart,
  XAxis,
  YAxis,
  Tooltip,
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Cell
} from 'recharts';

export function AdminSparkline({ points = [], color = '#2563eb' }) {
  const values = points.map((item) => Number(item.value ?? item) || 0);
  if (!values.length) return <div className="admin-sparkline-empty">—</div>;
  const width = 120;
  const height = 34;
  const max = Math.max(1, ...values);
  const min = Math.min(0, ...values);
  const range = max - min || 1;
  const coords = values.map((value, index) => ({
    x: (index / Math.max(1, values.length - 1)) * width,
    y: height - ((value - min) / range) * (height - 4) - 2
  }));
  const path = coords.map((point, index) => `${index ? 'L' : 'M'} ${point.x} ${point.y}`).join(' ');
  return (
    <svg className="admin-sparkline" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Xu hướng 14 ngày">
      <path d={path} fill="none" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
      {coords.slice(-1).map((point, index) => <circle key={index} cx={point.x} cy={point.y} r="3" fill={color} />)}
    </svg>
  );
}

function ChartEmpty({ text = 'Chưa có dữ liệu trong khoảng thời gian này.' }) {
  return <div className="admin-chart-empty">{text}</div>;
}

export function AdminLineChart({ data = [], dataKey = 'logins', loading = false, title, description, range, onRangeChange }) {
  if (loading) return <div className="admin-chart-skeleton" aria-label="Đang tải biểu đồ" />;
  return (
    <section className="panel admin-chart-panel" aria-label={title}>
      <div className="panel-heading">
        <div><h2>{title}</h2><p className="muted">{description}</p></div>
        {onRangeChange && (
          <select className="admin-chart-range" value={range} onChange={(event) => onRangeChange(event.target.value)} aria-label="Khoảng thời gian">
            <option value="7">7 ngày</option>
            <option value="30">30 ngày</option>
          </select>
        )}
      </div>
      {!data.length ? <ChartEmpty /> : (
        <div className="admin-chart-body">
          <ResponsiveContainer width="100%" height={270}>
            <LineChart data={data} margin={{ top: 12, right: 12, left: -8, bottom: 4 }}>
              <CartesianGrid stroke="#edf2f7" strokeDasharray="3 3" />
              <XAxis dataKey="_id" tick={{ fill: '#7b8799', fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fill: '#7b8799', fontSize: 12 }} />
              <Tooltip />
              <Line type="monotone" dataKey={dataKey} name="Đăng nhập" stroke="#2563eb" strokeWidth={3} dot={{ r: 3, fill: '#2563eb' }} activeDot={{ r: 5 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function AdminDonutChart({ data = [], loading = false, title = 'Người dùng theo vai trò', description = 'Phân bố tài khoản đang hoạt động.' }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const colors = ['#2563eb', '#f97316', '#94a3b8'];
  if (loading) return <div className="admin-chart-skeleton" aria-label="Đang tải biểu đồ" />;
  return (
    <section className="panel admin-chart-panel" aria-label={title}>
      <div className="panel-heading"><div><h2>{title}</h2><p className="muted">{description}</p></div></div>
      {!total ? <ChartEmpty /> : (
        <div className="admin-donut-layout">
          <ResponsiveContainer width="60%" height={270}>
            <PieChart>
              <Pie data={data} dataKey="value" nameKey="name" innerRadius={68} outerRadius={105} paddingAngle={2}>
                {data.map((item, index) => <Cell key={item.name} fill={colors[index % colors.length]} />)}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
          <div className="admin-donut-center"><strong>{total}</strong><span>người dùng</span></div>
          <ul className="admin-donut-legend">
            {data.map((item, index) => (
              <li key={item.name}>
                <span className="swatch" style={{ background: colors[index % colors.length] }} />
                <span>{item.name}</span><strong>{item.value}</strong>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

export function AdminStackedBarChart({ data = [], loading = false, title = 'Cảnh báo theo ngày', description = 'Cảnh báo phân theo mức độ.' }) {
  if (loading) return <div className="admin-chart-skeleton" aria-label="Đang tải biểu đồ" />;
  return (
    <section className="panel admin-chart-panel" aria-label={title}>
      <div className="panel-heading"><div><h2>{title}</h2><p className="muted">{description}</p></div></div>
      {!data.length ? <ChartEmpty /> : (
        <div className="admin-chart-body">
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={data} margin={{ top: 12, right: 12, left: -8, bottom: 4 }}>
              <CartesianGrid stroke="#edf2f7" strokeDasharray="3 3" />
              <XAxis dataKey="_id" tick={{ fill: '#7b8799', fontSize: 12 }} />
              <YAxis allowDecimals={false} tick={{ fill: '#7b8799', fontSize: 12 }} />
              <Tooltip />
              <Legend />
              <Bar dataKey="critical" name="Nghiêm trọng" stackId="alerts" fill="#2563eb" />
              <Bar dataKey="warning" name="Cảnh báo" stackId="alerts" fill="#f97316" />
              <Bar dataKey="info" name="Thông tin" stackId="alerts" fill="#94a3b8" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function AdminHorizontalBarChart({ data = [], loading = false, title = 'Trạng thái đồng bộ repository', description = 'Thành công, lỗi hoặc chưa đồng bộ.' }) {
  if (loading) return <div className="admin-chart-skeleton" aria-label="Đang tải biểu đồ" />;
  return (
    <section className="panel admin-chart-panel" aria-label={title}>
      <div className="panel-heading"><div><h2>{title}</h2><p className="muted">{description}</p></div></div>
      {!data.length ? <ChartEmpty /> : (
        <div className="admin-chart-body">
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={data} layout="vertical" margin={{ top: 12, right: 20, left: 100, bottom: 4 }}>
              <CartesianGrid stroke="#edf2f7" strokeDasharray="3 3" />
              <XAxis type="number" allowDecimals={false} tick={{ fill: '#7b8799', fontSize: 12 }} />
              <YAxis type="category" dataKey="name" tick={{ fill: '#52647d', fontSize: 11 }} width={90} />
              <Tooltip />
              <Legend />
              <Bar dataKey="success" name="Thành công" stackId="sync" fill="#2563eb" />
              <Bar dataKey="error" name="Lỗi" stackId="sync" fill="#f97316" />
              <Bar dataKey="pending" name="Chưa đồng bộ" stackId="sync" fill="#94a3b8" />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </section>
  );
}

export function AdminHealthRadar({ data, loading = false, compare = false, onCompareChange }) {
  const chartRef = useRef(null);
  const chartData = useMemo(() => {
    if (!data?.axes?.length) return [];
    return data.axes.map((axis) => ({
      axis: axis.label,
      formula: axis.formula,
      current: data.current?.[axis.key] ?? 0,
      previous: data.previous?.[axis.key] ?? 0
    }));
  }, [data]);

  function downloadPng() {
    const svg = chartRef.current?.querySelector('svg');
    if (!svg) return;
    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 600;
      const context = canvas.getContext('2d');
      context.fillStyle = '#fff';
      context.fillRect(0, 0, 900, 600);
      context.drawImage(image, 0, 0, 900, 600);
      URL.revokeObjectURL(url);
      const link = document.createElement('a');
      link.download = 'suc-khoe-he-thong.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    image.src = url;
  }

  if (loading) return <div className="admin-chart-skeleton radar-skeleton" aria-label="Đang tải biểu đồ sức khỏe" />;
  return (
    <section className="panel admin-chart-panel admin-health-panel" aria-label="Hệ thống">
      <div className="panel-heading">
        <div><h2>Hệ thống</h2><p className="muted">Điểm tổng hợp trên thang 0–100</p></div>
        <label className="admin-compare-toggle">
          <input type="checkbox" checked={compare} onChange={(event) => onCompareChange(event.target.checked)} />
          So với 30 ngày trước
        </label>
      </div>
      {!chartData.length ? <ChartEmpty /> : (
        <div className="admin-radar-layout">
          <div className="admin-radar-score"><strong>{data?.total ?? 0}</strong><span>Điểm tổng</span></div>
          <div className="admin-radar-chart" ref={chartRef}>
            <ResponsiveContainer width="100%" height={320}>
              <RadarChart data={chartData} outerRadius="70%">
                <PolarGrid />
                <PolarAngleAxis dataKey="axis" tick={{ fill: '#52647d', fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 100]} tickCount={6} tick={{ fill: '#94a3b8', fontSize: 10 }} />
                <Tooltip formatter={(value, name) => [`${value}/100`, name === 'current' ? '30 ngày này' : '30 ngày trước']} />
                <Radar name="30 ngày này" dataKey="current" stroke="#2563eb" fill="#2563eb" fillOpacity={0.20} strokeWidth={2} dot />
                {compare && <Radar name="30 ngày trước" dataKey="previous" stroke="#f97316" fill="#f97316" fillOpacity={0.12} strokeWidth={2} dot />}
                <Legend />
              </RadarChart>
            </ResponsiveContainer>
          </div>
          <button type="button" className="button secondary button-sm admin-radar-download" onClick={downloadPng}>Tải ảnh PNG</button>
        </div>
      )}
    </section>
  );
}
