import { useEffect, useRef, type ReactNode } from 'react';
import { ArrowDownToLine } from 'lucide-react';
import { formatResult, numericDomain, toCsv, validReading, type Profile, type Reading } from '../domain/model';
export const dateLabel = (time: number | null) => time === null ? 'Horário desconhecido' : new Date(time).toLocaleString('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit'
});
const sampleTime = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
});

export function CsvButton({ profile, readings, filename }: { profile: Profile; readings: Reading[]; filename: string }) {
  function download() {
    const url = URL.createObjectURL(new Blob([toCsv(profile, readings)], { type: 'text/csv;charset=utf-8;' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return <button className="button secondary" disabled={!readings.length} onClick={download}>
    <ArrowDownToLine size={16} aria-hidden="true" />Exportar CSV
  </button>;
}

export function TrendPanel({ title, hours, onPeriod, children }: {
  title: string;
  hours: number;
  onPeriod: (hours: number) => void;
  children: ReactNode;
}) {
  return <section className="panel trend-panel">
    <div className="panel-head">
      <h2>{title}</h2>
      <div className="periods" role="group" aria-label="Período">
        {[1, 6, 24].map(value => <button key={value} aria-pressed={value === hours} onClick={() => onPeriod(value)}>{value}h</button>)}
      </div>
    </div>
    {children}
  </section>;
}

export function HistoryChart({
  profile,
  readings
}: {
  profile: Profile;
  readings: Reading[];
}) {
  if (!readings.length) return <p className="chart-empty">Nenhuma leitura no período.</p>;
  if (profile.kind === 'categorical') {
    const valid = readings.filter(r => validReading(profile, r));
    return <div className="distribution" aria-label="Distribuição dos resultados no período">{Object.entries(profile.choices).map(([key, choice]) => {
        const label = `${choice.symbol} ${choice.label}`;
        const count = valid.filter(r => r.result?.value === key).length;
        return <div key={key}><div><strong>{label}</strong><span>{count} leituras</span></div><meter min="0" max={Math.max(1, valid.length)} value={count} aria-label={label} /></div>;
      })}<p className="muted">Contagem de resultados válidos. A sequência dos eventos está na tabela.</p></div>;
  }
  const isState = profile.kind === 'boolean';
  const [lo, hi] = numericDomain(profile, readings);
  const ticks = profile.kind === 'boolean'
    ? [{ value: 0, label: profile.labels.no }, { value: 1, label: profile.labels.yes }]
    : [0, .25, .5, .75, 1].map(fraction => {
        const value = lo + (hi - lo) * fraction;
        return { value, label: value.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) };
      });
  const width = 560;
  const height = 224;
  const left = isState ? 176 : 64;
  const right = 12;
  const verticalPadding = isState ? 42 : 17;
  const start = readings[0].measuredAt!;
  const end = readings.at(-1)!.measuredAt!;
  const plotWidth = width - left - right;
  const x = (time: number) => left + (start === end ? .5 : (time - start) / (end - start)) * plotWidth;
  const y = (value: number) => height - verticalPadding - (value - lo) / (hi - lo) * (height - 2 * verticalPadding);
  let path = '';
  let previous: number | null = null;
  const points = readings.flatMap(reading => {
    if (!validReading(profile, reading) || !reading.result || reading.result.kind === 'categorical') {
      previous = null;
      return [];
    }
    const time = reading.measuredAt!;
    const value = reading.result.kind === 'boolean' ? Number(reading.result.value) : reading.result.value;
    const px = x(time);
    const py = y(value);
    if (previous === null || time - previous > 20 * 60000) path += `M${px},${py} `;
    else if (isState) path += `H${px} V${py} `;
    else path += `L${px},${py} `;
    previous = time;
    return [{ reading, time, px, py }];
  });
  if (!points.length) return <p className="chart-empty">Nenhuma leitura válida no período.</p>;
  const label = profile.kind === 'numeric' && profile.unit ? `${profile.label} (${profile.unit})` : profile.label;
  const origins = new Set(points.map(({ reading }) => reading.source));
  const originLabel = origins.size > 1 ? 'Sensor físico e simulação' : origins.has('physical_sensor') ? 'Sensor físico' : 'Simulação';
  const axisTime = end - start < 3600000 ? (time: number) => sampleTime.format(time) : dateLabel;
  return <figure className="chart">
    <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Histórico de ${label}. Dados de ${originLabel.toLocaleLowerCase('pt-BR')}.`}>
      {ticks.map(({ value, label: tick }) => <g key={value}>
        <line x1={left} x2={width - right} y1={y(value)} y2={y(value)} stroke="currentColor" opacity=".2" />
        <text x={left - 8} y={y(value)} dominantBaseline="middle" textAnchor="end">{tick}</text>
      </g>)}
      <path className="chart-line" d={path} fill="none" stroke={isState ? '#286f86' : '#287451'} strokeWidth="2.5" strokeLinejoin="round" />
      {points.map(({ reading, time, px, py }, index) => <circle key={reading.id}
        className={index === points.length - 1 ? 'chart-point is-latest' : 'chart-point'}
        cx={px} cy={py} r={points.length < 10 ? 4 : 3.5} fill={isState ? '#286f86' : '#287451'}>
        <title>{`${sampleTime.format(time)} · ${formatResult(profile, reading)}`}</title>
      </circle>)}
    </svg>
    <div className="chart-times">
      <span>{axisTime(start)}</span>
      {end - start > 2 * 3600000 && <span>{axisTime((start + end) / 2)}</span>}
      {end !== start && <span>{axisTime(end)}</span>}
    </div>
    <figcaption>{profile.kind === 'numeric' && profile.unit && <span>{profile.unit}</span>}<span>{originLabel}</span></figcaption>
  </figure>;
}
export function ReadingsTable({
  profile,
  readings,
  compact = false,
}: {
  profile: Profile;
  readings: Reading[];
  compact?: boolean;
}) {
  const table = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (location.hash !== '#readings') return;
    const frame = requestAnimationFrame(() => {
      table.current?.scrollIntoView({ block: 'start' });
      table.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  return <div id="readings" className="table-wrap" ref={table} tabIndex={-1}>
    {readings.length ? <table className={compact ? 'readings-table compact' : 'readings-table'}>
      <caption>Leituras de {profile.label}</caption>
      <thead><tr>
        <th scope="col">Coleta</th>
        <th scope="col">Resultado</th>
        {!compact && <><th scope="col">Qualidade</th><th scope="col">Origem</th></>}
      </tr></thead>
      <tbody>{[...readings].reverse().map(reading => <tr key={reading.id}>
        <td>{dateLabel(reading.measuredAt)}{!compact && <small>Sequência {reading.sequence}</small>}</td>
        <td>{formatResult(profile, reading)}</td>
        {!compact && <>
          <td>{reading.quality === 'sensor_error' ? 'Erro de aquisição' : validReading(profile, reading) ? 'Válido' : 'Incompatível'}</td>
          <td>{reading.source === 'simulation' ? 'Simulação' : 'Sensor físico'}</td>
        </>}
      </tr>)}</tbody>
    </table> : <p className="panel-empty">Nenhuma leitura para listar.</p>}
  </div>;
}
