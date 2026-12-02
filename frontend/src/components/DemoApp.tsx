import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { createDemo, scenarioReadings } from '../data/mock';
import { formatResult, inPeriod } from '../domain/model';
import type { PanelAlert } from '../domain/panel';
import { presentationProfiles as profiles } from '../domain/profiles';
import { AlertList } from './AlertList';
import { CsvButton, dateLabel, HistoryChart, ReadingsTable, TrendPanel } from './History';
import { PanelLayout, usePanelTab } from './PanelLayout';
import { usePanelTools } from './PanelTools';
import { SensorCards } from './SensorCards';

const compactRows = 8;

export function DemoApp() {
  const { farm, scenario } = usePanelTools();
  const tab = usePanelTab();
  const [demo] = useState(() => createDemo(Date.now()));
  const [profileId, setProfileId] = useState(profiles[0].id);
  const [hours, setHours] = useState(24);
  const [showAll, setShowAll] = useState(false);
  const profile = profiles.find(item => item.id === profileId)!;
  const readings = scenarioReadings(demo.readings[profileId], scenario);
  const filtered = inPeriod(readings, demo.latestAt, hours);
  const undated = readings.filter(reading => reading.measuredAt === null);
  const rows = [...filtered, ...undated];
  const alerts = scenario === 'ready' ? demo.alerts : [];

  function selectProfile(id: string) {
    setProfileId(id);
    setShowAll(false);
  }

  function selectPeriod(value: number) {
    setHours(value);
    setShowAll(false);
  }

  function openAlert(alert: PanelAlert) {
    selectProfile(alert.channelId);
    setHours(demo.latestAt - alert.openedAt > 6 * 3600000 ? 24 : 6);
    location.hash = 'history';
  }

  const measurement = <label className="field">Medição
    <select value={profileId} onChange={event => selectProfile(event.target.value)}>
      {profiles.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
    </select>
  </label>;
  const trend = <TrendPanel title={profile.label} hours={hours} onPeriod={selectPeriod}>
    {!filtered.length && undated.length
      ? <p className="chart-empty">Leituras com horário desconhecido. <a className="inline-link" href="#readings">Consultar tabela</a></p>
      : <HistoryChart profile={profile} readings={filtered} />}
    {tab === 'overview' && <div className="panel-footer"><a href="#history">Ver histórico <ArrowRight size={16} aria-hidden="true" /></a></div>}
  </TrendPanel>;

  return <PanelLayout mode="demo" tab={tab} context={farm.area || 'Área demonstrativa'} actions={tab === 'history' ? measurement : undefined}>
    {tab === 'overview' && <>
      <SensorCards selected={profileId} onSelect={selectProfile} items={profiles.map(sensor => {
        const reading = scenarioReadings(demo.readings[sensor.id], scenario).at(-1);
        return {
          id: sensor.id, profileId: sensor.id, label: sensor.label,
          result: formatResult(sensor, reading),
          detail: reading ? dateLabel(reading.measuredAt) : undefined,
        };
      })} />
      <div className="overview-grid">
        {trend}
        <section className="panel recent-alerts">
          <h2>Alertas recentes</h2>
          <AlertList items={alerts.slice(0, 2)} onSelect={openAlert} empty="Nenhum alerta neste cenário." />
          {alerts.length > 0 && <a className="inline-link" href="#alerts">Ver todos os alertas <ArrowRight size={15} aria-hidden="true" /></a>}
        </section>
      </div>
    </>}
    {tab === 'history' && <>
      {trend}
      <section className="panel">
        <div className="panel-head">
          <div><h2>Leituras</h2><p>{rows.length} no período</p></div>
          <CsvButton profile={profile} readings={rows} filename={`teko-demo-${profile.id}-${hours}h.csv`} />
        </div>
        <ReadingsTable profile={profile} readings={showAll ? rows : rows.slice(-compactRows)} compact />
        {rows.length > compactRows && <button className="button secondary load-more" onClick={() => setShowAll(value => !value)}>
          {showAll ? 'Mostrar leituras recentes' : 'Mostrar todas as leituras'}
        </button>}
      </section>
    </>}
    {tab === 'alerts' && <section className="panel">
      <AlertList items={alerts} onSelect={openAlert} empty="Nenhum alerta neste cenário." />
    </section>}
    {tab === 'device' && <section className="panel">
      <h2>ESP32 demonstrativa</h2>
      <dl className="device-data">
        <div><dt>Identificador</dt><dd>esp32-demo</dd></div>
        <div><dt>Origem</dt><dd>Simulação no navegador</dd></div>
        <div><dt>Canais</dt><dd>{profiles.length}</dd></div>
        <div><dt>Intervalo de amostragem</dt><dd>15 minutos</dd></div>
        <div><dt>Última amostra</dt><dd>{readings.length ? dateLabel(readings.at(-1)!.measuredAt) : 'Sem leituras'}</dd></div>
      </dl>
    </section>}
  </PanelLayout>;
}
