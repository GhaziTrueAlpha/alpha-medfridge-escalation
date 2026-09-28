'use strict';

const DEFAULTS = { thresholdC: 8, hysteresisC: 1, repeatMinutes: 5, snoozeMinutes: 10, maxAlerts: 12, horizonMinutes: 120 };

function toNumber(value) {
  if (value === null || value === undefined || value === '' || typeof value === 'boolean') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function clampInt(value, min, max, fallback) {
  const n = toNumber(value);
  return n === null ? fallback : Math.min(max, Math.max(min, Math.round(n)));
}

function runExcursion(rawConfig, script) {
  const cfg = Object.assign({}, DEFAULTS, rawConfig && typeof rawConfig === 'object' ? rawConfig : {});
  const thresholdRaw = toNumber(cfg.thresholdC);
  const hysteresisRaw = toNumber(cfg.hysteresisC);
  const threshold = thresholdRaw === null ? DEFAULTS.thresholdC : thresholdRaw;
  const hysteresis = hysteresisRaw === null ? DEFAULTS.hysteresisC : Math.max(0, hysteresisRaw);
  const repeatMin = clampInt(cfg.repeatMinutes, 1, 60, DEFAULTS.repeatMinutes);
  const snoozeMin = clampInt(cfg.snoozeMinutes, 1, 60, DEFAULTS.snoozeMinutes);
  const maxAlerts = clampInt(cfg.maxAlerts, 1, 60, DEFAULTS.maxAlerts);
  const horizon = clampInt(cfg.horizonMinutes, 1, 720, DEFAULTS.horizonMinutes);
  const reason = cfg.reason === 'power' ? 'power' : 'temperature';
  const events = (Array.isArray(script) ? script : [])
    .filter((e) => e && Number.isFinite(e.atMinute))
    .slice()
    .sort((a, b) => a.atMinute - b.atMinute);
  const startTemp = toNumber(cfg.startTempC);
  let temp = startTemp === null ? threshold + 1 : startTemp;
  let peak = temp;
  let alerts = 0;
  let nextAlertAt = 0;
  let backupOn = false;
  let result = 'timeout';
  const log = [];

  function finish() {
    return { result: result, alerts: alerts, peakC: peak, backupOn: backupOn, log: log };
  }

  for (let minute = 0; minute <= horizon; minute += 1) {
    for (const ev of events) {
      if (ev.atMinute !== minute) continue;
      const reading = toNumber(ev.temp);
      if (reading !== null) {
        temp = reading;
        peak = Math.max(peak, temp);
      }
      if (ev.action === 'ack' || ev.action === 'safe') {
        result = ev.action;
        if (backupOn) {
          backupOn = false;
          log.push({ minute: minute, type: 'backup_off' });
        }
        log.push({ minute: minute, type: ev.action, peakC: peak });
        return finish();
      }
      if (ev.action === 'snooze') {
        nextAlertAt = minute + snoozeMin;
        log.push({ minute: minute, type: 'snoozed', until: nextAlertAt });
      }
    }
    if (reason === 'temperature' && temp <= threshold - hysteresis) {
      result = 'recovered';
      log.push({ minute: minute, type: 'recovered', tempC: temp });
      if (backupOn) {
        backupOn = false;
        log.push({ minute: minute, type: 'backup_off' });
      }
      return finish();
    }
    if (minute >= nextAlertAt) {
      alerts += 1;
      if (!backupOn) {
        backupOn = true;
        log.push({ minute: minute, type: 'backup_on' });
      }
      log.push({ minute: minute, type: 'alert', number: alerts, tempC: temp });
      if (alerts >= maxAlerts) {
        result = 'exhausted';
        log.push({ minute: minute, type: 'exhausted', alerts: alerts });
        return finish();
      }
      nextAlertAt = minute + repeatMin;
    }
  }
  return finish();
}

module.exports = { runExcursion: runExcursion, clampInt: clampInt, toNumber: toNumber, DEFAULTS: DEFAULTS };
