'use strict';

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const root = path.join(__dirname, '..');
const file = path.join(root, 'blueprint', 'medfridge_guard.yaml');
const errors = [];
const text = fs.readFileSync(file, 'utf8');
const fail = (msg) => errors.push(msg);

if (text.includes('\t')) fail('YAML must not contain tabs');
for (const marker of ['blueprint:', 'domain: automation', 'input:', 'triggers:', 'conditions:', 'actions:']) {
  if (!text.includes(marker)) fail('missing section ' + marker);
}
const inputBlock = text.slice(text.indexOf('  input:'), text.indexOf('mode:'));
const declared = new Set([...inputBlock.matchAll(/^    ([a-z_]+):\s*$/gm)].map((m) => m[1]));
if (declared.size === 0) fail('no blueprint inputs found');
for (const m of text.matchAll(/!input\s+([a-z_]+)/g)) {
  if (!declared.has(m[1])) fail('undeclared !input ' + m[1]);
}
const body = text.replace(inputBlock, '');
for (const name of declared) {
  if (!new RegExp('\\b' + name + '\\b').test(body)) fail('unused input ' + name);
}
if ((text.match(/\{\{/g) || []).length !== (text.match(/\}\}/g) || []).length) fail('unbalanced {{ }}');
if ((text.match(/\{%/g) || []).length !== (text.match(/%\}/g) || []).length) fail('unbalanced {% %}');
for (const action of ['MEDFRIDGE_ACK', 'MEDFRIDGE_SNOOZE', 'MEDFRIDGE_SAFE']) {
  if (!text.includes('action: ' + action)) fail('missing notification action ' + action);
}
for (const id of ['ack', 'safe', 'snooze', 'recovered']) {
  if (!new RegExp('^\\s+id: ' + id + '$', 'm').test(text)) fail('missing wait trigger id ' + id);
}
if (!/^mode: single$/m.test(text)) fail('mode: single is required');
if (!/^max_exceeded: silent$/m.test(text)) fail('max_exceeded: silent is required');
for (const service of ['notify.', 'switch.turn_on', 'switch.turn_off', 'logbook.log']) {
  if (!text.includes(service)) fail('missing service call ' + service);
}
if (!text.includes('channel: medfridge_alerts')) fail('missing alert channel');
const sim = spawnSync(process.execPath, [path.join(root, 'tests', 'run_sim.js')], { encoding: 'utf8' });
if (sim.status !== 0) fail('simulator tests failed: ' + (sim.stderr || sim.stdout));
if (errors.length) {
  console.error('MedFridge validation failed:\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log('MedFridge blueprint OK: ' + declared.size + ' inputs, 4 wait ids, 3 notification actions; simulator green.');
