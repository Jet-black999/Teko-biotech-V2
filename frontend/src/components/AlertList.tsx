import { ArrowUpRight, Check, TriangleAlert } from 'lucide-react';
import type { PanelAlert } from '../domain/panel';
import { dateLabel } from './History';

export function AlertList({ items, onSelect, empty = 'Nenhum alerta registrado.' }: {
  items: PanelAlert[];
  onSelect: (alert: PanelAlert) => void;
  empty?: string;
}) {
  if (!items.length) return <p className="panel-empty">{empty}</p>;
  return <ul className="occurrences">
    {items.map(alert => {
      const active = alert.status === 'active';
      const Icon = active ? TriangleAlert : Check;
      return <li key={alert.id}>
        <button className="occurrence" onClick={() => onSelect(alert)}>
          <span className={active ? 'occurrence-mark is-active' : 'occurrence-mark'}><Icon size={17} aria-hidden="true" /></span>
          <span className="occurrence-content">
            <span className={active ? 'occurrence-status is-active' : 'occurrence-status'}>{active ? 'Em aberto' : 'Resolvido'}</span>
            <strong>{alert.title}</strong>
            <span>{alert.measurement}</span>
            <time dateTime={new Date(alert.resolvedAt ?? alert.openedAt).toISOString()}>{dateLabel(alert.resolvedAt ?? alert.openedAt)}</time>
          </span>
          <ArrowUpRight className="occurrence-arrow" size={15} aria-hidden="true" />
        </button>
      </li>;
    })}
  </ul>;
}
