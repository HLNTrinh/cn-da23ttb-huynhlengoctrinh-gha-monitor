import { useMemo, useRef, useState } from 'react';
import {
  Radar,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  ResponsiveContainer,
  Tooltip,
  Legend
} from 'recharts';

const colors = ['#2563eb', '#f97316', '#7c3aed', '#64748b'];

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0 giây';
  const minutes = Math.floor(seconds / 60);
  const remaining = Math.round(seconds % 60);
  if (!minutes) return `${remaining} giây`;
  return `${minutes} phút ${remaining} giây`;
}

function RadarTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div className="radar-tooltip">
      <strong>{label}</strong>
      {payload.map((item) => {
        const raw = item.payload?.raw?.[item.dataKey];
        return (
          <div key={item.dataKey}>
            <span>{item.name}</span>
            <b>{item.value}/100</b>
            {raw !== undefined && (
              <small>
                {item.payload.unit === 'percent'
                  ? `${Number(raw).toFixed(1)}%`
                  : formatDuration(raw)}
              </small>
            )}
          </div>
        );
      })}
    </div>
  );
}

export default function RadarHealthChart({
  axes = [],
  series = [],
  loading = false,
  title = 'Sức khỏe tổng thể',
  description = 'So sánh các tiêu chí sức khỏe của quy trình.',
  onAxisClick
}) {
  const chartRef = useRef(null);
  const [hidden, setHidden] = useState(() => new Set());

  const visibleSeries = useMemo(
    () => series.filter((item) => item.enoughData && !hidden.has(item.workflowId)),
    [series, hidden]
  );

  const chartData = useMemo(() => axes.map((axis) => {
    const point = { axis: axis.label, key: axis.key, unit: axis.unit };
    visibleSeries.forEach((item) => {
      point[item.workflowId] = item.score[axis.key] ?? 0;
      point.raw = {
        ...(point.raw || {}),
        [item.workflowId]: item.raw
      };
    });
    return point;
  }), [axes, visibleSeries]);

  function toggleSeries(workflowId) {
    setHidden((current) => {
      const next = new Set(current);
      if (next.has(workflowId)) next.delete(workflowId);
      else next.add(workflowId);
      return next;
    });
  }

  function downloadPng() {
    const svg = chartRef.current?.querySelector('svg');
    if (!svg) return;

    const clone = svg.cloneNode(true);
    clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
    const blob = new Blob([new XMLSerializer().serializeToString(clone)], {
      type: 'image/svg+xml;charset=utf-8'
    });
    const url = URL.createObjectURL(blob);
    const image = new Image();
    image.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = 900;
      canvas.height = 600;
      const context = canvas.getContext('2d');
      context.fillStyle = '#ffffff';
      context.fillRect(0, 0, canvas.width, canvas.height);
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      URL.revokeObjectURL(url);
      const link = document.createElement('a');
      link.download = 'suc-khoe-quy-trinh.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    };
    image.src = url;
  }

  const insufficient = series.filter((item) => !item.enoughData);

  return (
    <section className="panel radar-panel" aria-label={title}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {description && <p className="muted">{description}</p>}
        </div>
        <button type="button" className="button secondary button-sm" onClick={downloadPng} disabled={!visibleSeries.length}>
          Tải ảnh PNG
        </button>
      </div>

      {loading ? (
        <div className="radar-skeleton" aria-label="Đang tải biểu đồ sức khỏe">
          <div />
        </div>
      ) : !series.length ? (
        <div className="empty-state">Chưa có dữ liệu trong khoảng thời gian này.</div>
      ) : (
        <div className="radar-layout">
          <div className="radar-chart-wrap" ref={chartRef}>
            <ResponsiveContainer width="100%" height={390}>
              <RadarChart data={chartData} outerRadius="72%">
                <PolarGrid gridType="polygon" />
                <PolarAngleAxis
                  dataKey="axis"
                  tick={{ fill: '#52647d', fontSize: 12 }}
                  onClick={(event) => onAxisClick?.(event?.value)}
                />
                <PolarRadiusAxis angle={90} domain={[0, 100]} tickCount={6} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                <Tooltip content={<RadarTooltip />} />
                {visibleSeries.map((item, index) => (
                  <Radar
                    key={item.workflowId}
                    name={item.name}
                    dataKey={item.workflowId}
                    stroke={colors[index % colors.length]}
                    fill={colors[index % colors.length]}
                    fillOpacity={0.2}
                    strokeWidth={2}
                    dot={{ r: 3, strokeWidth: 1, fill: '#fff' }}
                  />
                ))}
                <Legend
                  onClick={(entry) => toggleSeries(entry.dataKey)}
                  formatter={(value) => value}
                />
              </RadarChart>
            </ResponsiveContainer>
            {insufficient.length > 0 && (
              <div className="radar-insufficient" aria-label="Workflow chưa đủ dữ liệu">
                {insufficient.map((item) => (
                  <span key={item.workflowId}>{item.name}: Chưa đủ dữ liệu</span>
                ))}
              </div>
            )}
          </div>

          <div className="radar-score-table">
            <div className="radar-score-heading">
              <span>Workflow</span>
              <strong>Điểm</strong>
            </div>
            {[...series].sort((a, b) => b.total - a.total).map((item, index) => (
              <button
                type="button"
                key={item.workflowId}
                className={`radar-score-row${hidden.has(item.workflowId) ? ' hidden' : ''}`}
                onClick={() => item.enoughData && toggleSeries(item.workflowId)}
              >
                <span className="rank">{index + 1}</span>
                <span className="radar-score-name">{item.name}</span>
                <strong>{item.enoughData ? item.total : '—'}</strong>
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
