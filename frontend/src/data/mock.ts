import { formatResult, type Reading, type Result } from '../domain/model.js';
import type { PanelAlert } from '../domain/panel.js';
import { presentationProfiles } from '../domain/profiles.js';

export type Scenario = 'ready' | 'empty' | 'error' | 'stale' | 'unknown';

const hourMs = 60 * 60 * 1000;
const interval = hourMs / 4;
const weather = [
  { hour: 0, soil: 38, temperature: 20, humidity: 77 },
  { hour: 4, soil: 35, temperature: 18, humidity: 84 },
  { hour: 8, soil: 33, temperature: 21, humidity: 80 },
  { hour: 10, soil: 34, temperature: 20, humidity: 92 },
  { hour: 11.5, soil: 51, temperature: 21, humidity: 94 },
  { hour: 14, soil: 46, temperature: 28, humidity: 68 },
  { hour: 16, soil: 42, temperature: 33, humidity: 56 },
  { hour: 17, soil: 39, temperature: 34, humidity: 51 },
  { hour: 18, soil: 37, temperature: 29, humidity: 63 },
  { hour: 22, soil: 32, temperature: 23, humidity: 73 },
  { hour: 23, soil: 29, temperature: 22, humidity: 76 },
  { hour: 24, soil: 27, temperature: 21, humidity: 79 },
];
type WeatherMetric = 'soil' | 'temperature' | 'humidity';

const metrics: Partial<Record<string, WeatherMetric>> = {
  'soil-moisture': 'soil',
  'air-temperature': 'temperature',
  'air-humidity': 'humidity',
};

function valueAt(hour: number, metric: WeatherMetric) {
  const index = weather.findIndex((point, step) => step > 0 && point.hour >= hour);
  const before = weather[index - 1];
  const after = weather[index];
  const fraction = (hour - before.hour) / (after.hour - before.hour);
  const value = before[metric] + (after[metric] - before[metric]) * fraction;
  return Math.round(value * 10) / 10;
}

export function createDemo(now: number) {
  const latestAt = Math.floor(now / interval) * interval;
  const start = latestAt - 24 * hourMs;
  const readings: Record<string, Reading[]> = Object.fromEntries(presentationProfiles.map(profile => [profile.id,
    Array.from({ length: 97 }, (_, index): Reading => {
      const hour = index / 4;
      const measuredAt = start + index * interval;
      const metric = metrics[profile.id];
      const result: Result = metric
        ? { kind: 'numeric', value: valueAt(hour, metric) }
        : { kind: 'boolean', value: hour >= 10 && hour < 11.5 };
      return {
        id: `demo-${profile.id}-${index + 1}`,
        deviceId: 'esp32-demo', sensorId: `sensor-${profile.id}`, channelId: profile.id,
        profileId: profile.id, profileVersion: profile.version, sequence: index + 1,
        measuredAt, receivedAt: measuredAt, timeQuality: 'synchronized',
        source: 'simulation', quality: 'valid', result,
      };
    }),
  ]));

  function alert(channelId: string, title: string, openingHour: number, recoveryHour?: number): PanelAlert {
    const profile = presentationProfiles.find(item => item.id === channelId)!;
    const opening = readings[channelId][openingHour * 4];
    const recovery = recoveryHour === undefined ? undefined : readings[channelId][recoveryHour * 4];
    return {
      id: opening.id,
      channelId,
      title,
      measurement: `${profile.label} · ${formatResult(profile, recovery ?? opening)}`,
      status: recovery ? 'resolved' : 'active',
      openedAt: opening.measuredAt!,
      resolvedAt: recovery?.measuredAt ?? null,
    };
  }

  return {
    latestAt,
    readings,
    alerts: [
      alert('soil-moisture', 'Umidade do solo baixa', 23),
      alert('air-temperature', 'Temperatura do ar alta', 16, 18),
    ],
  };
}

export function scenarioReadings(readings: Reading[], scenario: Scenario): Reading[] {
  if (scenario === 'empty') return [];
  if (scenario === 'stale') return readings.map(reading => ({
    ...reading,
    measuredAt: reading.measuredAt === null ? null : reading.measuredAt - hourMs / 2,
    receivedAt: reading.receivedAt - hourMs / 2,
  }));
  if (scenario === 'unknown') return readings.map(reading => ({
    ...reading,
    measuredAt: null,
    timeQuality: 'unknown',
  }));
  const last = readings.at(-1);
  if (scenario === 'error' && last) return [
    ...readings.slice(0, -1),
    { ...last, quality: 'sensor_error', result: null },
  ];
  return readings;
}
