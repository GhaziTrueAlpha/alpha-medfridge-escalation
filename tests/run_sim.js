'use strict';

const assert = require('assert');
const { runExcursion, clampInt } = require('../sim/escalation_engine.js');
let passed = 0;

function check(name, fn) {
  fn();
  passed += 1;
  console.log('ok - ' + name);
}

check('second alert acknowledged stops escalation and releases relay', () => {
  const r = runExcursion({ startTempC: 9, thresholdC: 8, repeatMinutes: 5, maxAlerts: 12 }, [
    { atMinute: 2, temp: 10.4 },
    { atMinute: 7, action: 'ack' }
  ]);
  assert.strictEqual(r.result, 'ack');
  assert.strictEqual(r.alerts, 2);
  assert.strictEqual(r.peakC, 10.4);
  assert.strictEqual(r.backupOn, false);
  assert.ok(r.log.some((e) => e.type === 'backup_off'));
});

check('snooze pushes the next alert out by snoozeMinutes', () => {
  const r = runExcursion({ startTempC: 9, repeatMinutes: 5, snoozeMinutes: 10, maxAlerts: 12 }, [
    { atMinute: 1, action: 'snooze' },
    { atMinute: 17, action: 'ack' }
  ]);
  const alertTimes = r.log.filter((e) => e.type === 'alert').map((e) => e.minute);
  assert.deepStrictEqual(alertTimes, [0, 11, 16]);
  assert.strictEqual(r.result, 'ack');
});

check('repeated snoozes never re-alert earlier than snoozeMinutes', () => {
  const r = runExcursion({ startTempC: 9, repeatMinutes: 2, snoozeMinutes: 10, maxAlerts: 12 }, [
    { atMinute: 1, action: 'snooze' },
    { atMinute: 12, action: 'snooze' },
    { atMinute: 25, action: 'safe' }
  ]);
  const alertTimes = r.log.filter((e) => e.type === 'alert').map((e) => e.minute);
  assert.deepStrictEqual(alertTimes, [0, 11, 22, 24]);
  for (const sn of r.log.filter((e) => e.type === 'snoozed')) {
    assert.ok(alertTimes.some((minute) => minute >= sn.minute + 10), 'snooze at minute ' + sn.minute + ' must delay next alert at least 10 minutes');
  }
  assert.strictEqual(r.result, 'safe');
});

check('recovery needs the hysteresis band and shuts the backup relay off', () => {
  const r = runExcursion({ startTempC: 9, thresholdC: 8, hysteresisC: 1, repeatMinutes: 5 }, [
    { atMinute: 1, temp: 7.4 },
    { atMinute: 2, temp: 7.0 }
  ]);
  assert.strictEqual(r.result, 'recovered');
  assert.strictEqual(r.alerts, 1);
  assert.strictEqual(r.backupOn, false);
});

check('exhaustion stops at maxAlerts and leaves the relay on for inspection', () => {
  const r = runExcursion({ startTempC: 10, maxAlerts: 4, repeatMinutes: 5, horizonMinutes: 120 }, []);
  assert.strictEqual(r.result, 'exhausted');
  assert.strictEqual(r.alerts, 4);
  assert.strictEqual(r.backupOn, true);
});

check('power-loss reason ignores cold temperature recovery', () => {
  const r = runExcursion({ reason: 'power', startTempC: 4, maxAlerts: 2, repeatMinutes: 5 }, [
    { atMinute: 1, temp: 3 }
  ]);
  assert.strictEqual(r.result, 'exhausted');
  assert.strictEqual(r.alerts, 2);
});

check('fuzzy sensor readings do not trigger recovery or corrupt peak', () => {
  const r = runExcursion({ startTempC: 9, thresholdC: 8, hysteresisC: 1, maxAlerts: 3, repeatMinutes: 5 }, [
    { atMinute: 1, temp: null },
    { atMinute: 2, temp: 'unavailable' },
    { atMinute: 3, temp: '' },
    { atMinute: 4, temp: 11.2 },
    { atMinute: 6, action: 'ack' }
  ]);
  assert.strictEqual(r.result, 'ack');
  assert.strictEqual(r.alerts, 2);
  assert.strictEqual(r.peakC, 11.2);
});

check('invalid simulator options fall back to safe bounds', () => {
  assert.strictEqual(clampInt('not-a-number', 1, 60, 12), 12);
  assert.strictEqual(clampInt(-5, 1, 60, 12), 1);
  assert.strictEqual(clampInt(999, 1, 60, 12), 60);
  const r = runExcursion({ startTempC: 9, maxAlerts: 0, repeatMinutes: -4, thresholdC: 'bad' }, []);
  assert.strictEqual(r.result, 'exhausted');
  assert.strictEqual(r.alerts, 1);
  assert.strictEqual(r.log[0].minute, 0);
});

console.log('MedFridge simulator: ' + passed + ' checks passed');
