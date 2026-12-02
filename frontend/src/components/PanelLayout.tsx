import { useEffect, useState, type ReactNode } from 'react';
import { Bell, Cpu, History, LayoutDashboard, Sprout } from 'lucide-react';
import type { PanelMode, PanelTab } from '../domain/panel';
import { PanelActions } from './PanelTools';

const tabs = [
  { id: 'overview', label: 'Início', icon: LayoutDashboard },
  { id: 'history', label: 'Histórico', icon: History },
  { id: 'alerts', label: 'Alertas', icon: Bell },
] as const;

function tabFromHash(): PanelTab {
  switch (location.hash) {
    case '#history':
    case '#readings':
      return 'history';
    case '#alerts':
      return 'alerts';
    case '#device':
      return 'device';
    default:
      return 'overview';
  }
}

export function usePanelTab() {
  const [tab, setTab] = useState(tabFromHash);
  useEffect(() => {
    const change = () => setTab(tabFromHash());
    window.addEventListener('hashchange', change);
    return () => window.removeEventListener('hashchange', change);
  }, []);
  return tab;
}

export function PanelLayout({ mode, tab, areaId, context, actions, children }: {
  mode: PanelMode;
  tab: PanelTab;
  areaId?: string;
  context?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  useEffect(() => {
    if (location.hash !== '#readings') window.scrollTo(0, 0);
  }, [tab]);

  return <div className="panel-layout">
    <a className="skip-link" href="#main" onClick={event => {
      event.preventDefault();
      document.getElementById('main')?.focus();
    }}>Pular para conteúdo</a>
    <header className="panel-top">
      <a className="panel-brand" href="#overview" aria-label="Tekó Biotech"><Sprout size={23} aria-hidden="true" /> <span>tekó <b>biotech</b></span></a>
      <div className="panel-context">{context}</div>
      {mode === 'demo' && <span className="simulation-label">Dados simulados</span>}
      <PanelActions areaId={areaId} />
    </header>
    <nav className="panel-navigation" aria-label="Seções do painel">
      {tabs.map(({ id, label, icon: Icon }) => <a key={id} href={'#' + id} aria-current={tab === id ? 'page' : undefined}>
        <Icon size={19} aria-hidden="true" />{label}
      </a>)}
      <a className="navigation-details" href="#device" aria-current={tab === 'device' ? 'page' : undefined}>
        <Cpu size={19} aria-hidden="true" />Detalhes do ponto
      </a>
    </nav>
    <main id="main" className="panel-main" tabIndex={-1}>
      <div className="panel-title">
        <h1>{tab === 'overview' ? 'Monitoramento' : tab === 'device' ? 'Detalhes do ponto' : tabs.find(item => item.id === tab)?.label}</h1>
        {actions}
      </div>
      {children}
    </main>
  </div>;
}
