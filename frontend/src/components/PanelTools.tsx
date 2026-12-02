import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ClipboardList, Copy, Settings, X } from 'lucide-react';
import { apiBase, loadFarmAreas, type FarmArea } from '../data/api';
import type { Scenario } from '../data/mock';
import type { PanelMode } from '../domain/panel';
import { FarmInputs, LiveFarmTriage, emptyFarm, type FarmDraft } from './FarmTriage';
import { IntegratedSimulator } from './IntegratedSimulator';
import { ProjectGuide } from './ProjectGuide';

function stored(key: string) { try { return localStorage.getItem(key) || ''; } catch { return ''; } }
function savedFarm(): FarmDraft {
  try {
    const value = JSON.parse(stored('teko-triagem-v1') || 'null');
    return value && typeof value === 'object' ? Object.fromEntries(Object.keys(emptyFarm).map(key => [key, typeof value[key] === 'string' ? value[key] : ''])) as FarmDraft : emptyFarm;
  } catch { return emptyFarm; }
}
function initialApi(): string {
  const configured = import.meta.env.VITE_API_BASE_URL as string | undefined;
  const defaultUrl = location.protocol === 'http:' ? `${location.protocol}//${location.hostname}:8000` : '';
  return stored('agrosponge-api-url') || (configured === '/' ? location.origin : configured || defaultUrl);
}
type Screen = 'triage' | 'settings' | 'simulation' | 'information' | 'integrated';
const scenarios: Record<Scenario, string> = {
  ready: 'Leituras disponíveis',
  empty: 'Sem leituras',
  error: 'Erro na aquisição',
  stale: 'Leituras antigas',
  unknown: 'Horário desconhecido',
};
type Tools = {
  farm: FarmDraft;
  apiUrl: string;
  areas: FarmArea[];
  scenario: Scenario;
  autoRefresh: boolean;
  open(screen: Screen, areaId?: string): void;
};
const Context = createContext<Tools | null>(null);
export function usePanelTools() { const value = useContext(Context); if (!value) throw new Error('Painel sem contexto.'); return value; }

export function PanelActions({ areaId }: { areaId?: string }) {
  const { open } = usePanelTools();
  return <div className="panel-actions">
    <button className="utility-button" aria-label="Minha lavoura" onClick={() => open('triage', areaId)}><ClipboardList size={19} aria-hidden="true" /><span>Minha lavoura</span></button>
    <button className="utility-button" aria-label="Configurações" onClick={() => open('settings', areaId)}><Settings size={20} aria-hidden="true" /></button>
  </div>;
}

export function PanelToolsProvider({ mode, onMode, children }: { mode: PanelMode; onMode(mode: PanelMode): void; children: ReactNode }) {
  const [farm, setFarm] = useState(savedFarm);
  const [draft, setDraft] = useState(farm);
  const [apiUrl, setApiUrl] = useState(initialApi);
  const [apiDraft, setApiDraft] = useState(apiUrl);
  const [screen, setScreen] = useState<Screen | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [areaResult, setAreaResult] = useState<{ url: string; areas: FarmArea[]; error: string } | null>(null);
  const [areaRefresh, setAreaRefresh] = useState(0);
  const [preferredArea, setPreferredArea] = useState<string>();
  const [farmSaving, setFarmSaving] = useState(false);
  const [scenario, setScenario] = useState<Scenario>('ready');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const dialog = useRef<HTMLDialogElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const legacyHash = useRef(false);
  const currentAreas = areaResult?.url === apiUrl ? areaResult : null;
  function reloadAreas() {
    setAreaResult(null);
    setAreaRefresh(value => value + 1);
  }
  function open(next: Screen, areaId?: string) {
    if (!dialog.current?.open) previousFocus.current = document.activeElement as HTMLElement;
    setDraft(savedFarm()); setApiDraft(apiUrl); setError(''); setScreen(next);
    setPreferredArea(areaId);
    if (next === 'triage') reloadAreas();
  }
  function close() {
    setScreen(null);
    if (legacyHash.current) { history.replaceState(null, '', `${location.pathname}${location.search}#overview`); legacyHash.current = false; }
  }
  useEffect(() => {
    const handleHash = () => {
      const hash = location.hash.slice(1);
      if (['triagem', 'configuracoes', 'simulacao', 'graficos', 'receita', 'usar', 'selo', 'guide'].includes(hash)) {
        legacyHash.current = true;
        open(hash === 'triagem' ? 'triage' : hash === 'configuracoes' ? 'settings' : ['simulacao', 'graficos', 'guide'].includes(hash) ? 'simulation' : 'information');
      } else if (legacyHash.current) { legacyHash.current = false; setScreen(null); }
    };
    handleHash(); window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);
  useEffect(() => {
    const element = dialog.current;
    if (screen && element && !element.open) element.showModal();
    if (!screen && element?.open) { element.close(); const target = previousFocus.current?.isConnected ? previousFocus.current : document.querySelector<HTMLElement>('[aria-label="Configurações"]'); target?.focus(); }
  }, [screen]);
  useEffect(() => { if (notice) { const timer = setTimeout(() => setNotice(''), 5000); return () => clearTimeout(timer); } }, [notice]);
  useEffect(() => {
    if (mode !== 'live') return;
    const controller = new AbortController();
    async function load() {
      try {
        if (!apiUrl) throw new Error('Configure o endereço da API na engrenagem para consultar as áreas.');
        const areas = await loadFarmAreas(apiBase(apiUrl), controller.signal);
        if (!controller.signal.aborted) setAreaResult({ url: apiUrl, areas, error: '' });
      } catch (failure) {
        if (!controller.signal.aborted) setAreaResult({ url: apiUrl, areas: [], error: failure instanceof Error ? failure.message : 'Não foi possível carregar as áreas.' });
      }
    }
    void load();
    return () => controller.abort();
  }, [mode, apiUrl, areaRefresh]);

  function saveFarm() {
    const value = Object.fromEntries(Object.entries(draft).map(([key, value]) => [key, value.trim()])) as FarmDraft;
    if (Object.values(value).some(field => !field)) { setError('Preencha os campos da lavoura ou escolha Não sei quando necessário.'); return; }
    try { localStorage.setItem('teko-triagem-v1', JSON.stringify(value)); }
    catch { setError('Não foi possível salvar neste navegador. Verifique as permissões de armazenamento.'); return; }
    setFarm(value); setNotice('Perfil da lavoura salvo neste navegador.'); close();
  }
  function onFarmSaved(area: FarmArea) {
    setAreaResult(current => {
      if (!current || current.url !== apiUrl) return current;
      return { ...current, areas: current.areas.map(item => item.area_id === area.area_id ? area : item) };
    });
    setAreaRefresh(value => value + 1);
    setNotice('Perfil da lavoura salvo no backend.');
    close();
  }
  function saveConnection() {
    try {
      const value = apiBase(apiDraft);
      localStorage.setItem('agrosponge-api-url', value);
      setApiUrl(value); setError(''); setNotice('Endereço da API salvo.');
    } catch (error) { setError(error instanceof Error ? error.message : 'Não foi possível salvar a conexão.'); }
  }
  async function copyLink() {
    const url = new URL(location.href);
    url.searchParams.set('mode', mode);
    try {
      await navigator.clipboard.writeText(url.toString());
      setNotice('Link copiado.');
    } catch {
      setNotice('Copie o endereço na barra do navegador.');
    }
  }

  return <Context.Provider value={{ farm, apiUrl, open, scenario, autoRefresh, areas: currentAreas?.areas ?? [] }}>
    {children}
    <dialog className={`utility-dialog ${screen === 'triage' ? 'triage-dialog' : ''}`} ref={dialog} aria-labelledby="utility-title" onCancel={event => { event.preventDefault(); if (!farmSaving) close(); }}>
      <div className="utility-heading">
        <h1 id="utility-title">{screen === 'triage' ? 'Minha lavoura' : screen === 'settings' ? 'Configurações' : screen === 'simulation' ? 'Explorar uma simulação' : screen === 'integrated' ? 'Simulação com backend e Telegram' : 'Sobre a solução'}</h1>
        <button className="icon-button" disabled={farmSaving} onClick={close} aria-label="Fechar"><X size={19} aria-hidden="true" /></button>
      </div>
      {screen === 'triage' && mode === 'live' && <LiveFarmTriage base={apiUrl} areas={currentAreas?.areas ?? []}
        preferredArea={preferredArea} loading={!currentAreas} error={currentAreas?.error ?? ''}
        localDraft={farm} onSaving={setFarmSaving} onSaved={onFarmSaved} onReload={reloadAreas} />}
      {screen === 'triage' && mode === 'demo' && <><p className="muted">O perfil de demonstração fica salvo neste navegador.</p><form className="triage-form" onSubmit={event => { event.preventDefault(); saveFarm(); }}>
        <FarmInputs draft={draft} onChange={setDraft} />
        {error && <p className="error" role="alert">{error}</p>}<button className="button primary-button" type="submit">Salvar e voltar ao painel</button>
      </form></>}
      {screen === 'settings' && <div className="settings-content">
        <section>
          <h2>Origem dos dados</h2>
          <div className="mode-options">{(['live', 'demo'] as const).map(value => <button className="button secondary" key={value} aria-pressed={mode === value} onClick={() => onMode(value)}>{value === 'live' ? 'Dados da API' : 'Demonstração'}</button>)}</div>
          {mode === 'demo' ? <label className="field settings-scenario">Cenário da demonstração
            <select value={scenario} onChange={event => setScenario(event.target.value as Scenario)}>
              {Object.entries(scenarios).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label> : <label className="checkbox"><input type="checkbox" checked={autoRefresh} onChange={event => setAutoRefresh(event.target.checked)} />Atualizar leituras automaticamente</label>}
        </section>
        <form className="settings-connection" onSubmit={event => { event.preventDefault(); saveConnection(); }}>
          <h2>Conexão</h2>
          <label className="field">Endereço da API<input type="url" value={apiDraft} onChange={event => setApiDraft(event.target.value)} required /></label>
          {error && <p className="error" role="alert">{error}</p>}
          <button className="button secondary" type="submit">Salvar conexão</button>
        </form>
        <section className="settings-actions">
          <button className="button secondary" onClick={() => setScreen('integrated')}>Abrir simulação integrada</button>
          <button className="button secondary" onClick={copyLink}><Copy size={16} aria-hidden="true" />Copiar link da tela</button>
        </section>
      </div>}
      {screen === 'integrated' && <IntegratedSimulator apiUrl={apiUrl} onView={(node, channel) => {
        const url = new URL(location.href); url.searchParams.set('mode', 'live'); url.searchParams.set('node', node); url.searchParams.set('channel', channel); url.hash = 'overview';
        location.assign(url.toString());
      }} />}
      {(screen === 'simulation'  || screen === 'information') && <ProjectGuide initialColor={new URLSearchParams(location.search).get('lote')} page={screen === 'simulation' ? 'simulation' : 'recipe'} triage={farm} onTriage={() => open('triage', preferredArea)} />}
      {notice && screen && <p className="notice" role="status">{notice}</p>}
    </dialog>
    {notice && !screen && <div className="toast" role="status">{notice}<button aria-label="Fechar aviso" onClick={() => setNotice('')}>×</button></div>}
  </Context.Provider>;
}
