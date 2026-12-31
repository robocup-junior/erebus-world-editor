// Right to left: the page's styles are logical (margin-inline-start, inset-inline-end, text-align:
// start, ...), so a language written right to left turns the page by itself (i18n.ts: dirOf). Only
// what is a picture of the field (the rotation dial) and the checks card (the map's fit keeps clear
// of it on the right) stay physical.
import { test } from 'vitest';
import assert from 'node:assert';
import fs from 'node:fs';
import path from 'node:path';

const PHYSICAL = /(?:^|[\s;{])(?:(?:margin|padding|border)-(?:left|right)|left|right)\s*:|text-align:\s*(?:left|right)/;
const KEPT_PHYSICAL = [/^\.rot-/, /^\.ed-checks$/];

test('the editor\'s styles turn with the language', () => {
  for (const file of ['editor.css', 'components.css']) {
    const css = fs.readFileSync(path.join(__dirname, '../src/styles', file), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    // each rule's selectors and body (a media query's rules are taken one by one)
    const rules = css.match(/[^{}]+\{[^{}]*\}/g) || [];
    for (const rule of rules) {
      const [sel, body] = rule.split('{');
      if (!PHYSICAL.test(body)) continue;
      const selectors = sel.split(',').map((s) => s.trim());
      assert.ok(selectors.every((s) => KEPT_PHYSICAL.some((k) => k.test(s))), `${file}: ${sel.trim()} has a left or right of its own`);
    }
  }
});

test('Persian is written right to left, the others left to right', () => {
  const i18n = fs.readFileSync(path.join(__dirname, '../src/i18n.ts'), 'utf8');
  const rtl = i18n.match(/const RTL = \[([^\]]*)\]/);
  assert.ok(rtl, 'RTL is in i18n.ts');
  const codes = rtl[1].split(',').map((s) => s.trim().replace(/'/g, ''));
  assert.ok(codes.includes('fa'));
  const langs = fs.readdirSync(path.join(__dirname, '../src/lang')).map((f) => f.replace(/\.json$/, ''));
  for (const l of langs) if (l !== 'fa') assert.ok(!codes.includes(l.split('-')[0]), `${l} is not right to left`);
});
