import type { Profile, Reading, Result } from '../domain/model';
export type Scenario = 'ready' | 'empty' | 'error' | 'stale' | 'unknown';
const numericPatterns: Record<string, { center: number; amplitude: number; cycle: number }> = {
  'soil-moisture': { center: 55, amplitude: 18, cycle: 14 },
  'air-temperature': { center: 23, amplitude: 6, cycle: 13 },
  'air-humidity': { center: 70, amplitude: -18, cycle: 13 },
  'temperature-demo': { center: 8, amplitude: 14, cycle: 8 }
};

export function sample(profile: Profile, sequence: number, time: number): Reading {
  let result: Result;
  if (profile.kind === 'numeric') {
    const { center, amplitude, cycle } = numericPatterns[profile.id] ?? { center: 49, amplitude: 28, cycle: 7 };
    result = { kind: 'numeric', value: Math.round((center + amplitude * Math.sin(sequence / cycle)) * 10) / 10 };
  } else if (profile.kind === 'categorical') {
    result = { kind: 'categorical', value: ['a', 'b', 'c'][Math.floor(sequence / 4) % 3] };
  } else {
    const wet = profile.id === 'rain-detected' ? sequence % 16 >= 12 : Math.floor(sequence / 3) % 2 === 0;
    result = { kind: 'boolean', value: wet };
  }
  return {
    id: `demo-${profile.id}-${sequence}`,
    deviceId: 'esp32-demo',
    sensorId: `canal-${profile.id}`,
    profileId: profile.id,
    profileVersion: profile.version,
    sequence,
    measuredAt: time,
    receivedAt: time + 500,
    timeQuality: 'synchronized',
    source: 'simulation',
    quality: 'valid',
    result
  };
}
export function createStore(profiles: Profile[], now: number): Record<string, Reading[]> {
  return Object.fromEntries(profiles.map(p => [p.id, Array.from({
    length: 97
  }, (_, i) => sample(p, i + 1, now - (96 - i) * 900000 - i % 4 * 20000))]));
}
export function scenarioReadings(readings: Reading[], scenario: Scenario, now: number): Reading[] {
  if (scenario === 'empty') return [];
  if (scenario === 'stale') return readings.map(r => ({
    ...r,
    measuredAt: r.measuredAt === null ? null : r.measuredAt - 1800000,
    receivedAt: r.receivedAt - 1800000
  }));
  if (scenario === 'unknown') return readings.map(r => ({
    ...r,
    measuredAt: null,
    timeQuality: 'unknown'
  }));
  if (scenario === 'error') return [...readings.slice(0, -1), {
    ...readings[readings.length - 1],
    quality: 'sensor_error',
    result: null,
    measuredAt: now
  }];
  return readings;
}
