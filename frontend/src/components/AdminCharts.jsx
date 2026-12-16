import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

const colors = {
  primary: 'var(--primary)',
  accent: 'var(--accent)',
  warning: 'var(--warning)',
  neutral: 'var(--neutral)',
  textMuted: 'var(--text-muted)',
  border: 'var(--border)'
};

function ChartEmpty({ text = 'Chưa có dữ liệu trong khoảng thời gian này.' }) {
  return <div className="admin-chart-empty">{text}</div>;
}

export function ChartCard({ title, description, loading = false, actions, children, className = '' }) {
  return (
    <section className={`panel admin-chart-panel${className ? ` ${className}` : ''}`} aria-label={title}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {description && <p className="muted">{description}</p>}
        </div>
        {actions}
      </div>
      <div className="admin-chart-card-content">
        {loading ? <div className="admin-chart-skeleton" aria-label={`Đang tải ${title}`} /> : children}
      </div>
    </section>
  );
}

function formatAxisDate(dateValue) {
  const date = String(dateValue ?? '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? date
    : new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', timeZone: 'UTC' }).format(parsed);
}

function formatTooltipDate(dateValue) {
  const date = String(dateValue ?? '');
  if (/^\d{4}-\d{2}-\d{2}$/.test(date)) return `${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
  const parsed = new Date(date);
  return Number.isNaN(parsed.getTime())
    ? date
    : new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' }).format(parsed);
}

function fillLoginDays(data, days) {
  const valuesByDay = new Map(data.map((item) => [item._id, Number(item.logins) || 0]));
  const today = new Date();
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));
  return Array.from({ length: days }, (_, index) => {
    const date = new Date(end);
    date.setUTCDate(end.getUTCDate() - days + index + 1);
    const key = date.toISOString().slice(0, 10);
    return { _id: key, logins: valuesByDay.get(key) ?? 0 };
  });
}

function LoginTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="admin-chart-tooltip">
      {formatTooltipDate(label)}: {payload[0].value} lượt đăng nhập
    </div>
  );
}

export function AdminLineChart({
  data = [],
  dataKey = 'logins',
  loading = false,
  title,
  description,
  range = '30',
  onRangeChange
}) {
  const dayCount = Number(range) === 7 ? 7 : 30;
  const chartData = fillLoginDays(data, dayCount);
  const maxValue = Math.max(0, ...chartData.map((item) => Number(item[dataKey]) || 0));
  const yMax = maxValue + 1;
  const tickCount = Math.min(yMax + 1, 6);
  const ticks = Array.from({ length: tickCount }, (_, index) => (
    Math.round(index * yMax / Math.max(1, tickCount - 1))
  ));
  const actions = onRangeChange && (
    <select
      className="admin-chart-range"
      value={range}
      onChange={(event) => onRangeChange(event.target.value)}
      aria-label="Khoảng thời gian đăng nhập"
    >
      <option value="7">7 ngày</option>
      <option value="30">30 ngày</option>
    </select>
  );

  return (
    <ChartCard title={title} description={description} loading={loading} actions={actions}>
      {maxValue === 0 ? <ChartEmpty text="Chưa có lượt đăng nhập trong khoảng thời gian này" /> : (
        <div className="admin-chart-body" role="img" aria-label={`${title}, ${dayCount} ngày`}>
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={chartData} margin={{ top: 12, right: 12, left: -8, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke={colors.border} strokeDasharray="3 4" />
              <XAxis
                dataKey="_id"
                tickFormatter={formatAxisDate}
                interval="preserveStartEnd"
                minTickGap={18}
                tick={{ fill: colors.textMuted, fontSize: 11 }}
                axisLine={{ stroke: colors.border }}
                tickLine={false}
              />
              <YAxis
                allowDecimals={false}
                domain={[0, yMax]}
                ticks={ticks}
                tick={{ fill: colors.textMuted, fontSize: 11 }}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip content={<LoginTooltip />} />
              <Bar dataKey={dataKey} name="Đăng nhập" fill={colors.primary} radius={[6, 6, 0, 0]} maxBarSize={26} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

function roleColor(item) {
  if (item.role === 'admin' || item.name === 'Quản trị viên') return colors.primary;
  if (item.role === 'viewer' || item.name === 'Developer') return colors.accent;
  return colors.neutral;
}

export function AdminDonutChart({
  data = [],
  loading = false,
  title = 'Người dùng theo vai trò',
  description = 'Phân bố tài khoản đang hoạt động.'
}) {
  const total = data.reduce((sum, item) => sum + (Number(item.value) || 0), 0);

  return (
    <ChartCard title={title} description={description} loading={loading}>
      <div className="admin-donut-layout" role="img" aria-label={`${title}: ${total} người dùng`}>
        <div className="admin-donut-visual">
          {total > 0 ? (
            <ResponsiveContainer width="100%" height={270}>
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  innerRadius="70%"
                  outerRadius="92%"
                  paddingAngle={0}
                  stroke="none"
                >
                  {data.map((item) => <Cell key={item.role ?? item.name} fill={roleColor(item)} />)}
                </Pie>
                <Tooltip formatter={(value) => [`${value} người dùng`, '']} />
              </PieChart>
            </ResponsiveContainer>
          ) : <div className="admin-donut-empty-ring" aria-hidden="true" />}
          <div className="admin-donut-center">
            <strong>{total}</strong>
            <span>người dùng</span>
          </div>
        </div>
        {data.length ? (
          <ul className="admin-donut-legend">
            {data.map((item) => {
              const value = Number(item.value) || 0;
              const percentage = total ? Math.round(value / total * 100) : 0;
              return (
                <li key={item.role ?? item.name} className={value === 0 ? 'is-zero' : ''}>
                  <span className="swatch" style={{ background: roleColor(item) }} />
                  <span>{item.name}</span>
                  <strong>{value}</strong>
                  <small>{percentage}%</small>
                </li>
              );
            })}
          </ul>
        ) : <ChartEmpty text="Chưa có dữ liệu vai trò." />}
      </div>
    </ChartCard>
  );
}

export function AdminStackedBarChart({
  data = [],
  loading = false,
  title = 'Cảnh báo theo ngày',
  description = 'Cảnh báo phân theo mức độ.'
}) {
  return (
    <ChartCard title={title} description={description} loading={loading}>
      {!data.length ? <ChartEmpty /> : (
        <div className="admin-chart-body" role="img" aria-label={title}>
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={data} margin={{ top: 12, right: 12, left: -8, bottom: 4 }}>
              <CartesianGrid vertical={false} stroke={colors.border} strokeDasharray="3 4" />
              <XAxis dataKey="_id" tick={{ fill: colors.textMuted, fontSize: 11 }} axisLine={{ stroke: colors.border }} tickLine={false} />
              <YAxis allowDecimals={false} tick={{ fill: colors.textMuted, fontSize: 11 }} axisLine={false} tickLine={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="critical" name="Nghiêm trọng" stackId="alerts" fill={colors.warning} />
              <Bar dataKey="warning" name="Cảnh báo" stackId="alerts" fill={colors.accent} />
              <Bar dataKey="info" name="Thông tin" stackId="alerts" fill={colors.neutral} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}

export function AdminHorizontalBarChart({
  data = [],
  loading = false,
  title = 'Trạng thái đồng bộ repository',
  description = 'Thành công, lỗi hoặc chưa đồng bộ.'
}) {
  return (
    <ChartCard title={title} description={description} loading={loading}>
      {!data.length ? <ChartEmpty /> : (
        <div className="admin-chart-body" role="img" aria-label={title}>
          <ResponsiveContainer width="100%" height={270}>
            <BarChart data={data} layout="vertical" margin={{ top: 12, right: 20, left: 100, bottom: 4 }}>
              <CartesianGrid horizontal={false} stroke={colors.border} strokeDasharray="3 4" />
              <XAxis type="number" allowDecimals={false} tick={{ fill: colors.textMuted, fontSize: 11 }} axisLine={{ stroke: colors.border }} tickLine={false} />
              <YAxis type="category" dataKey="name" tick={{ fill: colors.text, fontSize: 11 }} width={90} axisLine={false} tickLine={false} />
              <Tooltip />
              <Legend />
              <Bar dataKey="success" name="Thành công" stackId="sync" fill={colors.primary} />
              <Bar dataKey="error" name="Lỗi" stackId="sync" fill={colors.warning} />
              <Bar dataKey="pending" name="Chưa đồng bộ" stackId="sync" fill={colors.neutral} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </ChartCard>
  );
}
