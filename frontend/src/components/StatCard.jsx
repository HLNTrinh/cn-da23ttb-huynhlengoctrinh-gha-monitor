import AdminIcon from './AdminIcon.jsx';
import DeltaBadge from './DeltaBadge.jsx';

export default function StatCard({
  icon,
  label,
  value,
  hint,
  current = 0,
  previous = 0,
  hasComparison = true,
  onClick,
  warning = false,
  hintAction = false
}) {
  const Tag = onClick ? 'button' : 'article';

  return (
    <Tag
      type={onClick ? 'button' : undefined}
      className={`admin-stat-card${onClick ? ' is-action' : ''}`}
      onClick={onClick}
    >
      <span className={`admin-stat-icon${warning ? ' is-warning' : ''}`}>
        <AdminIcon name={icon} />
      </span>
      <span className="admin-stat-data">
        <span className="admin-stat-label">{label}</span>
        <strong className="admin-stat-value">{value}</strong>
        <span className={`admin-stat-hint${hintAction ? ' is-link' : ''}${warning ? ' is-warning' : ''}`} title={hint}>
          {hint}
        </span>
        <DeltaBadge current={current} previous={previous} hasComparison={hasComparison} />
      </span>
    </Tag>
  );
}
