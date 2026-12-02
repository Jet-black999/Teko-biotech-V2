import { formatResult, numericDomain, validReading, type Profile, type Reading } from '../domain/model';
export const dateLabel = (time: number | null) => time === null ? 'Horário desconhecido' : new Date(time).toLocaleString('pt-BR', {
  day: '2-digit',
  month: '2-digit',
  hour: '2-digit',
  minute: '2-digit'
});
const sampleTime = new Intl.DateTimeFormat('pt-BR', {
  day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'
});
export function HistoryChart({
  profile,
  readings
}: {
  profile: Profile;
  readings: Reading[];
}) {
  if (!readings.length) return <div className="empty">Nenhuma leitura com horário conhecido neste período.</div>;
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
  const height = 192;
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
  if (!points.length) return <div className="empty">Nenhuma leitura válida para exibir no gráfico.</div>;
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
      <path d={path} fill="none" stroke={isState ? '#286f86' : '#327b59'} strokeWidth="2.5" strokeLinejoin="round" />
      {points.map(({ reading, time, px, py }) => <circle key={reading.id} cx={px} cy={py} r={points.length > 50 ? 2 : 3} fill={isState ? '#286f86' : '#327b59'}>
        <title>{`${sampleTime.format(time)} · ${formatResult(profile, reading)}`}</title>
      </circle>)}
    </svg>
    <div className="chart-times"><span>{axisTime(start)}</span>{end !== start && <span>{axisTime(end)}</span>}</div>
    <figcaption><strong>{label} · {originLabel}.</strong> Intervalos superiores a 20 minutos aparecem como lacunas.</figcaption>
  </figure>;
}
export function ReadingsTable({
  profile,
  readings
}: {
  profile: Profile;
  readings: Reading[];
}) {
  return <div className="table-wrap"><table><caption>Leituras de {profile.label} · {readings.length} registros</caption><thead><tr><th scope="col">Coleta</th><th scope="col">Resultado</th><th scope="col">Qualidade</th><th scope="col">Origem</th></tr></thead><tbody>{[...readings].reverse().map(r => <tr key={r.id}><td>{dateLabel(r.measuredAt)}<small>Sequência {r.sequence}</small></td><td>{formatResult(profile, r)}</td><td>{r.quality === 'sensor_error' ? 'Erro de aquisição' : validReading(profile, r) ? 'Válido' : 'Incompatível'}</td><td>{r.source === 'simulation' ? 'Simulação' : 'Sensor físico'}</td></tr>)}</tbody></table>{!readings.length && <p className="empty">Nenhum registro disponível.</p>}</div>;
}
