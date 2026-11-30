// ══════════════════════════════════════════════════════════════
// LES BRIQUES DES TABLEAUX DE BORD
//
// Une carte d'indicateur et un en-tête de panneau, partagés par l'espace
// agent/admin et l'espace citoyen : les deux tableaux de bord ont le même
// dessin (styles/AgentPage.css), et il ne doit exister qu'à un endroit.
// ══════════════════════════════════════════════════════════════
import Icon from './Icon';

export function KpiCard({
  label,
  value,
  icon,
  color,
  description,
}) {
  return (
    <div
      className={`agent-kpi-card ${color}`}
    >

      <div className="kpi-card-top">

        <div>
          <span className="kpi-card-label">
            {label}
          </span>

          <strong className="kpi-card-value">
            {value}
          </strong>
        </div>

        <div className="kpi-card-icon">
          <Icon
            name={icon}
            size={21}
          />
        </div>

      </div>

      <span className="kpi-card-description">
        {description}
      </span>

    </div>
  );
}

export function PanelHeader({
  icon,
  title,
  subtitle,
}) {
  return (
    <div className="agent-panel-header">

      <div className="panel-title-icon">
        <Icon
          name={icon}
          size={18}
        />
      </div>

      <div>
        <h3>{title}</h3>
        <span>{subtitle}</span>
      </div>

    </div>
  );
}
