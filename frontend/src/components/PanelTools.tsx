import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { ArrowLeft, ClipboardList, Settings, X } from 'lucide-react';
import { apiBase, loadFarmAreas, type FarmArea } from '../data/api';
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
type Tools = { farm: FarmDraft; apiUrl: string; areas: FarmArea[]; areasError: string; areasLoading: boolean; open(screen: Screen, areaId?: string): void };
const Context = createContext<Tools | null>(null);
export function usePanelTools() { const value = useContext(Context); if (!value) throw new Error('Painel sem contexto.'); return value; }

export function PanelActions({ areaId }: { areaId?: string }) {
  const { open } = usePanelTools();
  return <div className="panel-actions"><button className="utility-button" onClick={() => open('triage', areaId)}><ClipboardList size={19} /><span>Minha lavoura</span></button><button className="utility-button" aria-label="Configurações" onClick={() => open('settings', areaId)}><Settings size={20} /></button></div>;
}

export function PanelToolsProvider({ mode, onMode, children }: { mode: 'demo' | 'live'; onMode(mode: 'demo' | 'live'): void; children: ReactNode }) {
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
  return <Context.Provider value={{ farm, apiUrl, open, areas: currentAreas?.areas ?? [], areasError: currentAreas?.error ?? '', areasLoading: mode === 'live' && !currentAreas }}>
    {children}
    <dialog className={`utility-dialog ${screen === 'triage' ? 'triage-dialog' : ''}`} ref={dialog} aria-labelledby="utility-title" onCancel={event => { event.preventDefault(); if (!farmSaving) close(); }}>
      <div className="utility-heading"><button className="utility-back" disabled={farmSaving} onClick={close}><ArrowLeft size={18} /> Voltar ao painel</button><button className="icon-button" disabled={farmSaving} onClick={close} aria-label="Fechar"><X size={19} /></button></div>
      <p className="eyebrow">TEKÓ · SUA LAVOURA</p>
      <h1 id="utility-title">{screen === 'triage' ? 'Vamos conhecer sua lavoura.' : screen === 'settings' ? 'Configurações' : screen === 'simulation' ? 'Explorar uma simulação' : screen === 'integrated' ? 'Simulação com backend e Telegram' : 'Sobre a solução'}</h1>
      {screen === 'triage' && mode === 'live' && <LiveFarmTriage base={apiUrl} areas={currentAreas?.areas ?? []}
        preferredArea={preferredArea} loading={!currentAreas} error={currentAreas?.error ?? ''}
        localDraft={farm} onSaving={setFarmSaving} onSaved={onFarmSaved} onReload={reloadAreas} />}
      {screen === 'triage' && mode === 'demo' && <><p className="muted">O perfil de demonstração fica salvo neste navegador.</p><form className="triage-form" onSubmit={event => { event.preventDefault(); saveFarm(); }}>
        <FarmInputs draft={draft} onChange={setDraft} />
        {error && <p className="error" role="alert">{error}</p>}<button className="button primary-button" type="submit">Salvar e voltar ao painel</button>
      </form></>}
      {screen === 'settings' && <div className="settings-content"><section><h2>Dados apresentados</h2><p className="muted">Escolha entre consultar o backend ou explorar exemplos fictícios.</p><div className="mode-options">{(['live', 'demo'] as const).map(value => <button className="button secondary" key={value} aria-pressed={mode === value} onClick={() => onMode(value)}>{value === 'live' ? 'Dados da API' : 'Demonstração'}</button>)}</div></section>
        <form className="settings-connection" onSubmit={event => { event.preventDefault(); saveConnection(); }}><h2>Conexão com o monitoramento</h2><label className="field">Endereço da API<input type="url" value={apiDraft} onChange={e => setApiDraft(e.target.value)} placeholder="http://192.168.1.10:8000" required /></label><p className="muted">No celular, use o IP do notebook na mesma rede. A API precisa permitir a origem deste painel.</p>{error && <p className="error" role="alert">{error}</p>}<button className="button secondary" type="submit">Salvar conexão</button></form>
        <section><h2>Perfil da lavoura</h2><button className="button secondary" onClick={() => open('triage', preferredArea)}>Editar cadastro e triagem</button></section>
        <section><h2>Demonstração com Telegram</h2><p className="muted">Envie valores fictícios para o backend e acompanhe os mesmos dados no painel e no bot.</p><button className="button secondary" onClick={() => setScreen('integrated')}>Abrir simulação integrada</button></section>
        <section><h2>Conheça o Tekó</h2><div className="mode-options"><button className="button secondary" onClick={() => { setError(''); setScreen('simulation'); }}>Explorar simulação</button><button className="button secondary" onClick={() => { setError(''); setScreen('information'); }}>Sobre a solução</button></div></section>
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

export function FarmSummary({ areaId }: { areaId?: string }) {
  const { farm: localFarm, areas, areasError, areasLoading, open } = usePanelTools();
  const profile = areas.find(area => area.area_id === areaId)?.profile;
  const farm = areaId ? (profile ? { ...profile, area: profile.name } : emptyFarm) : localFarm;
  if (areaId && areasLoading) return <div className="farm-summary"><p role="status">Carregando cadastro da lavoura…</p></div>;
  if (areaId && areasError) return <div className="farm-summary"><p>Cadastro da lavoura indisponível.</p><button className="inline-link" onClick={() => open('triage', areaId)}>Tentar novamente</button></div>;
  return farm.area ? <div className="farm-summary"><div><strong>{farm.area}</strong><p>{farm.crop || 'Cultura não informada'} · Solo: {farm.soil || 'não informado'} · Irrigação: {farm.irrigation || 'não informada'}</p></div><button className="inline-link" onClick={() => open('triage', areaId)}>Editar perfil</button></div> : <div className="farm-summary"><div><strong>{areaId || 'Conheça melhor sua lavoura.'}</strong><p>Cadastre a lavoura, a cultura e o tipo de solo.</p></div><button className="button secondary" onClick={() => open('triage', areaId)}>Fazer cadastro e triagem</button></div>;
}
