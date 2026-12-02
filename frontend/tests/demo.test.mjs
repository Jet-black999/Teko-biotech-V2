import test from 'node:test';
import assert from 'node:assert/strict';
import { createDemo, scenarioReadings } from '../.test-build-api/data/mock.js';
import { inPeriod, validReading } from '../.test-build-api/domain/model.js';
import { presentationProfiles } from '../.test-build-api/domain/profiles.js';
import { resolvePanelMode } from '../.test-build-api/domain/panel.js';

test('presentation and Telegram links take priority over the saved mode', () => {
  assert.equal(resolvePanelMode('?mode=demo', 'live', true), 'demo');
  assert.equal(resolvePanelMode('?mode=live&node=node-mvp-01&channel=air-temperature-01', 'demo', false), 'live');
  assert.equal(resolvePanelMode('', null, true), 'live');
  assert.equal(resolvePanelMode('', 'demo', true), 'demo');
});

test('the demonstration covers 24 hours for each sensor with valid timestamps and results', () => {
  const now = Date.UTC(2026, 11, 1, 15, 9);
  const demo = createDemo(now);
  assert.deepEqual(demo, createDemo(now));
  assert.ok(demo.latestAt <= now);
  for (const profile of presentationProfiles) {
    const series = demo.readings[profile.id];
    assert.equal(inPeriod(series, demo.latestAt, 24).length, 97);
    assert.equal(inPeriod(series, demo.latestAt, 6).length, 25);
    assert.equal(inPeriod(series, demo.latestAt, 1).length, 5);
    assert.ok(series.every(reading => validReading(profile, reading)
      && reading.timeQuality === 'synchronized' && reading.source === 'simulation'));
  }
  assert.deepEqual(new Set(demo.readings['rain-detected'].map(reading => reading.result.value)), new Set([false, true]));
});

test('mock alerts link to measurements in the series and diagnostic scenarios keep the demo intact', () => {
  const demo = createDemo(Date.UTC(2026, 11, 1, 15));
  const [soil, temperature] = demo.alerts;
  const soilSeries = demo.readings[soil.channelId];
  const airSeries = demo.readings[temperature.channelId];
  assert.equal(soil.status, 'active');
  assert.ok(soilSeries.find(reading => reading.measuredAt === soil.openedAt).result.value < 30);
  assert.equal(temperature.status, 'resolved');
  assert.ok(airSeries.find(reading => reading.measuredAt === temperature.openedAt).result.value >= 33);
  assert.ok(airSeries.find(reading => reading.measuredAt === temperature.resolvedAt).result.value < 33);
  assert.equal(scenarioReadings(soilSeries, 'empty').length, 0);
  assert.equal(scenarioReadings(soilSeries, 'error').at(-1).result, null);
  assert.ok(scenarioReadings(soilSeries, 'unknown').every(reading => reading.measuredAt === null));
  assert.ok(soilSeries.every(reading => reading.measuredAt !== null));
});
