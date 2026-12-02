import { useEffect, useRef, useState } from 'react';
import { ArrowRight, RefreshCw } from 'lucide-react';
import {
  apiBase, loadAlerts, loadCatalog, loadHistory, loadLatest, loadUnknownTime, normalizeReading,
  type AgeStatus, type Alert, type LatestChannel, type NodeDevice,
} from '../data/api';
import { formatResult, inPeriod, type Reading } from '../domain/model';
import type { PanelAlert } from '../domain/panel';
import { presentationProfiles } from '../domain/profiles';
import { AlertList } from './AlertList';
import { CsvButton, dateLabel, HistoryChart, ReadingsTable, TrendPanel } from './History';
import { PanelLayout, usePanelTab } from './PanelLayout';
import { usePanelTools } from './PanelTools';
import { SensorCards } from './SensorCards';

type ChannelHistory = {
  key: string;
  readings: Reading[];
  undated: Reading[];
  nextCursor: string | null;
  fromAt: string;
  updatedAt: number;
  expanded: boolean;
};

const sensorProfileIds = [...presentationProfiles.map(profile => profile.id), 'soil-moisture-digital'];
const contactLabels: Record<AgeStatus['status'], string> = {
  fresh: 'Comunicação recente',
  stale: 'Comunicação atrasada',
  unknown: 'Comunicação desconhecida',
  no_data: 'Sem comunicação',
};
const freshnessLabels: Record<AgeStatus['status'], string> = {
  fresh: 'Leitura recente',
  stale: 'Leitura antiga',
  unknown: 'Recência desconhecida',
  no_data: 'Sem leitura',
};

function configuredBase(url: string) {
  try { return url ? apiBase(url) : ''; } catch { return ''; }
}

function showDate(value?: string | null) {
  const epoch = value ? Date.parse(value) : NaN;
  return dateLabel(Number.isFinite(epoch) ? epoch : null);
}

function failureMessage(error: unknown, fallback: string) {
  return error instanceof Error ? error.message : fallback;
}

export function LiveApp() {
  const { areas, apiUrl, open, autoRefresh } = usePanelTools();
  const tab = usePanelTab();
  const demoLink = location.pathname + '?mode=demo#overview';
  const base = configuredBase(apiUrl);
  const [nodeId, setNodeId] = useState(() => new URLSearchParams(location.search).get('node') ?? '');
  const [channelId, setChannelId] = useState(() => new URLSearchParams(location.search).get('channel') ?? '');
  const [allAlerts, setAllAlerts] = useState(() => !new URLSearchParams(location.search).has('channel'));
  const [hours, setHours] = useState(6);
  const [revision, setRevision] = useState(0);
  const [catalogResult, setCatalogResult] = useState<{ base: string; value: Awaited<ReturnType<typeof loadCatalog>> } | null>(null);
  const [catalogError, setCatalogError] = useState<{ base: string; message: string } | null>(null);
  const [snapshot, setSnapshot] = useState<{ key: string; channels: LatestChannel[] } | null>(null);
  const [history, setHistory] = useState<ChannelHistory | null>(null);
  const [historyError, setHistoryError] = useState<{ key: string; message: string } | null>(null);
  const [alertResult, setAlertResult] = useState<{ key: string; items: Alert[]; failed: boolean } | null>(null);
  const [loadingMore, setLoadingMore] = useState(false);
  const [moreError, setMoreError] = useState('');
  const pagination = useRef<{ key: string; controller: AbortController } | null>(null);

  const catalog = catalogResult?.base === base ? catalogResult.value : null;
  const nodes = catalog?.devices.filter((device): device is NodeDevice => device.role === 'node') ?? [];
  const node = nodes.find(item => item.id === nodeId) ?? nodes[0];
  const selectedNodeId = node?.id;
  const sensorChannels = sensorProfileIds.flatMap(id => node?.channels.filter(item => item.profile_id === id) ?? []);
  const orderedChannels = [
    ...sensorChannels,
    ...(node?.channels.filter(item => !sensorProfileIds.includes(item.profile_id)) ?? []),
  ];
  const channel = orderedChannels.find(item => item.channel_id === channelId) ?? orderedChannels[0];
  const selectedChannelId = channel?.channel_id;
  const profile = catalog?.profiles.find(item => item.id === channel?.profile_id && item.version === channel.profile_version);
  const pointKey = JSON.stringify([base, selectedNodeId]);
  const selectionKey = JSON.stringify([pointKey, selectedChannelId, hours]);
  const alertChannel = tab === 'alerts' && !allAlerts ? selectedChannelId : undefined;
  const alertKey = JSON.stringify([pointKey, alertChannel]);
  const latestChannels = snapshot?.key === pointKey ? snapshot.channels : [];
  const latestChannel = latestChannels.find(item => item.channel_id === selectedChannelId);
  const last = normalizeReading(latestChannel?.reading);
  const currentHistory = history?.key === selectionKey ? history : null;
  const known = currentHistory ? inPeriod(currentHistory.readings, currentHistory.updatedAt, hours) : [];
  const undated = currentHistory?.undated ?? [];
  const rows = [...known, ...undated];
  const readingError = historyError?.key === selectionKey ? historyError.message : '';
  const catalogMessage = catalogError?.base === base ? catalogError.message : '';
  const currentAlerts = alertResult?.key === alertKey ? alertResult : null;
  const farmName = areas.find(area => area.area_id === node?.area_id)?.profile?.name;
  const refresh = () => setRevision(value => value + 1);

  function selectPoint(id: string, measurement?: string) {
    setNodeId(id);
    setChannelId(measurement ?? '');
    const url = new URL(location.href);
    url.searchParams.set('mode', 'live');
    url.searchParams.set('node', id);
    if (measurement) url.searchParams.set('channel', measurement);
    else {
      url.searchParams.delete('channel');
      setAllAlerts(true);
    }
    window.history.replaceState(null, '', url);
  }

  function openAlert(alert: PanelAlert) {
    if (!selectedNodeId) return;
    selectPoint(selectedNodeId, alert.channelId);
    setHours(Date.now() - alert.openedAt > 6 * 3600000 ? 24 : 6);
    location.hash = 'history';
  }

  function showAllAlerts() {
    setAllAlerts(true);
    const url = new URL(location.href);
    url.searchParams.delete('channel');
    window.history.replaceState(null, '', url);
  }

  useEffect(() => {
    if (!autoRefresh || !base) return;
    const timer = setInterval(() => setRevision(value => value + 1), 10000);
    return () => clearInterval(timer);
  }, [autoRefresh, base]);

  useEffect(() => {
    if (!base) return;
    const controller = new AbortController();
    setCatalogError(null);
    loadCatalog(base, controller.signal).then(value => {
      if (!controller.signal.aborted) setCatalogResult({ base, value });
    }).catch(error => {
      if (!controller.signal.aborted) setCatalogError({ base, message: failureMessage(error, 'Falha ao carregar pontos.') });
    });
    return () => controller.abort();
  }, [base, revision]);

  useEffect(() => {
    if (!base || !selectedNodeId) return;
    const controller = new AbortController();
    loadAlerts(base, selectedNodeId, alertChannel, controller.signal).then(items => {
      if (!controller.signal.aborted) setAlertResult({ key: alertKey, items, failed: false });
    }).catch(() => {
      if (controller.signal.aborted) return;
      setAlertResult(previous => ({ key: alertKey, items: previous?.key === alertKey ? previous.items : [], failed: true }));
    });
    return () => controller.abort();
  }, [base, selectedNodeId, alertChannel, alertKey, revision]);

  useEffect(() => {
    if (!base || !selectedNodeId || !selectedChannelId) return;
    const controller = new AbortController();
    const fromAt = new Date(Date.now() - hours * 3600000).toISOString();
    Promise.all([
      loadLatest(base, selectedNodeId, controller.signal),
      loadHistory(base, selectedNodeId, selectedChannelId, fromAt, controller.signal),
      loadUnknownTime(base, selectedNodeId, selectedChannelId, controller.signal),
    ]).then(([channels, page, receivedWithoutTime]) => {
      if (controller.signal.aborted) return;
      setSnapshot({ key: pointKey, channels });
      const updatedAt = Date.now();
      const orderedUndated = receivedWithoutTime.sort((a, b) => a.receivedAt - b.receivedAt);
      setHistory(previous => {
        if (previous?.key === selectionKey && (previous.expanded || pagination.current?.key === selectionKey)) {
          const readings = new Map(previous.readings.map(reading => [reading.id, reading]));
          for (const reading of page.readings) readings.set(reading.id, reading);
          return { ...previous, readings: inPeriod([...readings.values()], updatedAt, hours), undated: orderedUndated, updatedAt };
        }
        return { ...page, key: selectionKey, fromAt, undated: orderedUndated, updatedAt, expanded: false };
      });
      setHistoryError(null);
    }).catch(error => {
      if (!controller.signal.aborted) setHistoryError({ key: selectionKey, message: failureMessage(error, 'Falha ao consultar leituras.') });
    });
    return () => controller.abort();
  }, [base, selectedNodeId, selectedChannelId, pointKey, selectionKey, hours, revision]);

  useEffect(() => {
    setMoreError('');
    return () => pagination.current?.controller.abort();
  }, [selectionKey]);

  async function loadMore() {
    if (!currentHistory?.nextCursor || loadingMore || !selectedNodeId || !selectedChannelId) return;
    const controller = new AbortController();
    pagination.current = { key: selectionKey, controller };
    setLoadingMore(true);
    setMoreError('');
    try {
      const page = await loadHistory(base, selectedNodeId, selectedChannelId, currentHistory.fromAt, controller.signal, currentHistory.nextCursor);
      if (controller.signal.aborted) return;
      setHistory(previous => {
        if (previous?.key !== selectionKey || previous.nextCursor !== currentHistory.nextCursor) return previous;
        const readings = new Map([...previous.readings, ...page.readings].map(reading => [reading.id, reading]));
        return { ...previous, readings: [...readings.values()], nextCursor: page.nextCursor, expanded: true };
      });
    } catch (error) {
      if (!controller.signal.aborted) setMoreError(failureMessage(error, 'Falha ao carregar mais leituras.'));
    } finally {
      if (pagination.current?.controller === controller) {
        pagination.current = null;
        setLoadingMore(false);
      }
    }
  }

  const alerts: PanelAlert[] = (currentAlerts?.items ?? []).map(item => {
    const monitored = node?.channels.find(candidate => candidate.channel_id === item.channel_id);
    const definition = catalog?.profiles.find(candidate => candidate.id === monitored?.profile_id && candidate.version === monitored.profile_version);
    const reading = normalizeReading(item.recovery_reading ?? item.opening_reading);
    const detail = monitored?.name ?? item.channel_id;
    const resolvedAt = item.resolved_at ? Date.parse(item.resolved_at) : NaN;
    return {
      id: item.id,
      channelId: item.channel_id,
      title: typeof item.rule?.label === 'string' ? item.rule.label : item.rule_id,
      measurement: definition && reading ? detail + ' · ' + formatResult(definition, reading) : detail,
      status: item.status,
      openedAt: Date.parse(item.opened_at),
      resolvedAt: Number.isFinite(resolvedAt) ? resolvedAt : null,
    };
  });
  const sensorCards = orderedChannels.map(item => {
    const definition = catalog?.profiles.find(candidate => candidate.id === item.profile_id && candidate.version === item.profile_version);
    const current = latestChannels.find(candidate => candidate.channel_id === item.channel_id);
    const reading = normalizeReading(current?.reading);
    return {
      id: item.channel_id,
      profileId: item.profile_id,
      label: item.name,
      result: !definition ? 'Perfil indisponível' : current ? formatResult(definition, reading ?? undefined) : '—',
      detail: reading ? (reading.source === 'simulation' ? 'Simulação · ' : '') + dateLabel(reading.measuredAt) : undefined,
    };
  });

  const awaiting = !!currentHistory && !known.length && !undated.length && latestChannel?.selection === 'no_data';
  const trend = <TrendPanel title={channel?.name ?? 'Histórico de leituras'} hours={hours} onPeriod={setHours}>
    {!profile ? <p className="chart-empty">Perfil do canal indisponível.</p>
      : awaiting ? <p className="chart-empty">Aguardando primeiras leituras</p>
      : !currentHistory ? <p className="chart-empty" role="status">{readingError ? 'Histórico indisponível' : 'Carregando leituras…'}</p>
      : !known.length && undated.length ? <p className="chart-empty">Há leituras com horário desconhecido. <a className="inline-link" href="#readings">Consultar tabela</a></p>
      : <HistoryChart profile={profile} readings={known} />}
    {known.length > 0 && undated.length > 0 && <p className="panel-card-note">
      {undated.length} {undated.length === 1 ? 'leitura sem horário' : 'leituras sem horário'}. <a className="inline-link" href="#readings">Consultar tabela</a>
    </p>}
    {tab === 'overview' && currentHistory && rows.length > 0 && <div className="panel-footer">
      <a href="#history">Ver histórico <ArrowRight size={16} aria-hidden="true" /></a>
    </div>}
  </TrendPanel>;
  const pointSelector = nodes.length > 1 && <label className="field">Ponto
    <select value={selectedNodeId} onChange={event => selectPoint(event.target.value)}>
      {nodes.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>
  </label>;
  const channelSelector = orderedChannels.length > 1 && <label className="field">Medição
    <select value={tab === 'alerts' && allAlerts ? '' : selectedChannelId} onChange={event => {
      if (!selectedNodeId) return;
      if (tab === 'alerts') setAllAlerts(!event.target.value);
      selectPoint(selectedNodeId, event.target.value || undefined);
    }}>
      {tab === 'alerts' && <option value="">Todas as medições</option>}
      {orderedChannels.map(item => <option key={item.channel_id} value={item.channel_id}>{item.name}</option>)}
    </select>
  </label>;
  const alertList = (items: PanelAlert[]) => <AlertList items={items} onSelect={openAlert}
    empty={currentAlerts?.failed ? 'Alertas indisponíveis.' : currentAlerts ? 'Nenhum alerta registrado.' : 'Carregando alertas…'} />;

  return <PanelLayout mode="live" tab={tab} areaId={node?.area_id} context={farmName || node?.name || 'Dados da API'}
    actions={tab === 'overview' ? pointSelector : undefined}>
    {!base && <section className="panel">
      <h2>Conecte seu monitoramento</h2>
      <div className="panel-feedback">
        <button className="button secondary" onClick={() => open('settings')}>Configurar API</button>
        <a className="button secondary" href={demoLink}>Abrir demonstração</a>
      </div>
    </section>}
    {catalogMessage && <div className="panel-feedback">
      <p className="error" role="alert">{catalogMessage}</p>
      <button className="button secondary" onClick={refresh}>Tentar novamente</button>
      <a className="button secondary" href={demoLink}>Abrir demonstração</a>
    </div>}
    {base && !catalog && !catalogMessage && <p className="panel-empty" role="status">Carregando pontos…</p>}
    {catalog && !node && <section className="panel">
      <h2>Nenhum ponto cadastrado</h2>
      <p className="panel-empty">Cadastre um ponto na API para acompanhar as leituras.</p>
      <a className="button secondary" href={demoLink}>Abrir demonstração</a>
    </section>}
    {node && !channel && <>
      {tab !== 'overview' && <div className="selection-bar">{pointSelector}</div>}
      <section className="panel">
        <h2>Nenhum canal cadastrado</h2>
        <p className="panel-empty">{node.name}</p>
        <a className="button secondary" href={demoLink}>Abrir demonstração</a>
      </section>
    </>}
    {node && channel && <>
      {tab !== 'overview' && (nodes.length > 1 || orderedChannels.length > 1) && <div className="selection-bar">
        {pointSelector}{channelSelector}
      </div>}
      {readingError && tab !== 'alerts' && <div className="panel-feedback">
        <p className="error" role="alert">{readingError}</p>
        <button className="button secondary" onClick={refresh}>Tentar novamente</button>
      </div>}
      {latestChannel?.selection === 'ambiguous_sessions' && tab !== 'alerts'
        && <p className="notice">O canal tem mais de uma sessão possível. Consulte as amostras no histórico.</p>}
      {tab === 'overview' && <>
        <SensorCards items={sensorCards} selected={channel.channel_id} onSelect={id => selectPoint(node.id, id)} />
        <div className="overview-grid">
          {trend}
          <section className="panel recent-alerts">
            <h2>Alertas recentes</h2>
            {alertList(alerts.slice(0, 3))}
            {alerts.length > 0 && <a className="inline-link" href="#alerts" onClick={showAllAlerts}>Ver todos os alertas <ArrowRight size={15} aria-hidden="true" /></a>}
          </section>
        </div>
        {awaiting && <div className="panel-feedback waiting-actions"><a className="button secondary" href={demoLink}>Abrir demonstração</a></div>}
      </>}
      {tab === 'history' && <>
        {trend}
        {profile && <section className="panel">
          <div className="panel-head">
            <div><h2>Leituras</h2><p>{rows.length} {rows.length === 1 ? 'registro carregado' : 'registros carregados'}</p></div>
            <CsvButton profile={profile} readings={rows} filename={'teko-' + node.id + '-' + channel.channel_id + '-' + hours + 'h.csv'} />
          </div>
          <ReadingsTable profile={profile} readings={rows} />
          {currentHistory?.nextCursor && <button className="button secondary load-more" onClick={loadMore} disabled={loadingMore}>{loadingMore ? 'Carregando…' : 'Carregar mais leituras'}</button>}
          {moreError && <p className="error" role="alert">{moreError}</p>}
        </section>}
      </>}
      {tab === 'alerts' && <section className="panel">
        {currentAlerts?.failed && alerts.length > 0 && <p className="notice">Exibindo a última consulta de alertas.</p>}
        {alertList(alerts)}
      </section>}
      {tab === 'device' && <section className="panel">
        <div className="panel-head">
          <h2>{node.name}</h2>
          <button className="button secondary" onClick={refresh}><RefreshCw size={16} aria-hidden="true" />Atualizar</button>
        </div>
        <dl className="device-data">
          <div><dt>Área</dt><dd>{node.area_id}</dd></div>
          <div><dt>Nó</dt><dd>{node.id}</dd></div>
          <div><dt>Gateway</dt><dd>{node.gateway_id}</dd></div>
          <div><dt>Canal e sensor</dt><dd>{channel.name} · {channel.sensor_id}</dd></div>
          <div><dt>Sessão</dt><dd>{node.current_boot_id ?? 'Não informada'}</dd></div>
          <div><dt>Contato por rádio</dt><dd>{node.enabled === false ? 'Desativado' : contactLabels[node.radio_contact.status]}</dd></div>
          <div><dt>Último contato</dt><dd>{showDate(node.radio_contact.observed_at)}</dd></div>
          <div><dt>Recência do canal</dt><dd>{latestChannel ? freshnessLabels[latestChannel.freshness.status] : 'Sem informação'}</dd></div>
          <div><dt>Última aquisição</dt><dd>{last ? dateLabel(last.measuredAt) : 'Sem leitura'}</dd></div>
          <div><dt>Recebimento na API</dt><dd>{last ? dateLabel(last.receivedAt) : 'Sem leitura'}</dd></div>
          <div><dt>Última consulta</dt><dd>{currentHistory ? dateLabel(currentHistory.updatedAt) : 'Aguardando consulta'}</dd></div>
        </dl>
      </section>}
    </>}
  </PanelLayout>;
}
