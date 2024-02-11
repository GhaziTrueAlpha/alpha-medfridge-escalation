'use strict';

const assert = require('assert');
const { runExcursion } = require('../sim/escalation_engine.js');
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

console.log('MedFridge simulator: ' + passed + ' checks passed');
