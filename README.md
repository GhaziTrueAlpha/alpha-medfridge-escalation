# MedFridge Guard: Refrigerated Medicine Outage Escalation

Households storing insulin or other refrigerated medicine need to know immediately when a fridge loses power or drifts warm, yet a single muted push notification is easy to miss. MedFridge Guard pairs temperature and power-loss triggers with actionable notifications that re-alert until someone acknowledges, then logs a recovery or exhaustion summary.

**Stack:** Home Automation - Home Assistant  
**Edition:** Public  
**Maintainer:** Alpha Insiders

## Features
- Actionable mobile notification with Acknowledge, Snooze, and Medicine moved actions that repeats until resolved
- Temperature and optional power-loss triggers with grace period, unavailable-sensor guard, and recovery hysteresis
- Peak-temperature, elapsed-time, and alert-count tracking with logbook audit entries and optional backup relay control
- Offline Node simulator and static blueprint validator covering acknowledgement, snooze, recovery, and alert-cap edge cases

## Quick start
```bash
Import blueprint/medfridge_guard.yaml from Settings > Automations > Blueprints, create an automation from it, then choose your fridge temperature sensor, optional power sensor(s), backup relay, and companion app notify service name. Run node tools/validate_blueprint.js to lint the blueprint and execute the offline simulator tests.
```

## Project layout
- `CHANGELOG.md`
- `LICENSE`
- `README.md`
- `VERSION`
- `blueprint/medfridge_guard.yaml`
- `docs/DEVLOG.md`
- `sim/escalation_engine.js`
- `tests/run_sim.js`
- `tools/validate_blueprint.js`

## Versioning
This repository follows a versioned commit timeline: each commit in the history records a concrete milestone, starting from 0.1.0 up to v1.0.0. See `CHANGELOG.md` for the full release timeline.

## License
MIT © 2026 Alpha Insiders
