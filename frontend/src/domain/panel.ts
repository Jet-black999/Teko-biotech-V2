export type PanelMode = 'live' | 'demo';
export type PanelTab = 'overview' | 'history' | 'alerts' | 'device';

export function resolvePanelMode(search: string, savedMode: string | null, hasConfiguredApi: boolean): PanelMode {
  const requested = new URLSearchParams(search).get('mode');
  if (requested === 'demo' || requested === 'live') return requested;
  if (savedMode === 'demo' || savedMode === 'live') return savedMode;
  return hasConfiguredApi ? 'live' : 'demo';
}

export type PanelAlert = {
  id: string;
  channelId: string;
  title: string;
  measurement: string;
  status: 'active' | 'resolved';
  openedAt: number;
  resolvedAt: number | null;
};
