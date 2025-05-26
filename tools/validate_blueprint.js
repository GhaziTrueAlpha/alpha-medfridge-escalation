'use strict';

const fs = require('fs');
const path = require('path');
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
if (errors.length) {
  console.error('MedFridge validation failed:\n- ' + errors.join('\n- '));
  process.exit(1);
}
console.log('MedFridge blueprint OK: ' + declared.size + ' declared inputs, template delimiters balanced.');
