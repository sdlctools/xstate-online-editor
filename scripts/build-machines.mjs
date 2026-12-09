#!/usr/bin/env node
/**
 * **The machines' data, at build time** — `yarn machines`, run first by `dev`, `mdx-editor`, `build` and every
 * `test*` script. Ported from `sim/scripts/build-registry.mjs`, but it needs no registry: every
 * `../machines/<id>/machine.json` in the repo is a machine.
 *
 * It writes, into `src/views/machines/generated/` (git-ignored):
 * - `index.json` — `{ machines: [{ id, title, states, rules, cases, traces }] }`, the counts the sidebar and the
 *   Machines page show (eager: small);
 * - `<id>.json` — `{ id, title, rules, facts, config, cases, traces }`: the rules, their fact names (read from the
 *   rules' conditions), the generated XState config (`engine/gen-xstate.mjs`, the generator the agreement test uses —
 *   it imports `node:fs`, so it runs here and never in the browser), the recorded cases (named facts, jq's answer and
 *   the reference; jq doesn't run in the browser) and the traces (each `traces/<KEY>/named-N.json`, in order).
 *
 * Node only: no jq, no plugin checkout.
 */

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

import { machineConfig } from '../../engine/gen-xstate.mjs';

const app = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const machinesDir = resolve(app, '..', 'machines');
const out = join(app, 'src', 'views', 'machines', 'generated');

/** Every fact name the rules' conditions (and the annotations') read. */
function factNames(rules) {
  const names = new Set();
  const walk = (c) => {
    if (typeof c === 'string') names.add(c);
    else if (c && typeof c === 'object') {
      for (const k of ['all', 'any']) if (c[k]) c[k].forEach(walk);
      if ('not' in c) walk(c.not);
    }
  };
  for (const l of rules.layers) for (const r of l.rules) walk(r.when);
  for (const a of rules.annotations ?? []) walk(a.when);
  return [...names];
}

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

const ids = existsSync(machinesDir)
  ? readdirSync(machinesDir, { withFileTypes: true })
      .filter((d) => d.isDirectory() && existsSync(join(machinesDir, d.name, 'machine.json')))
      .map((d) => d.name)
      .sort()
  : [];

// A machine removed from the repo leaves no stale file behind.
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });

const index = [];
for (const folder of ids) {
  const dir = join(machinesDir, folder);
  const m = readJson(join(dir, 'machine.json'));
  const rules = readJson(join(dir, m.rules));
  const cases = existsSync(join(dir, 'cases.json')) ? readJson(join(dir, 'cases.json')).cases : [];
  const traces = [];
  const td = join(dir, m.traces ?? 'traces');
  if (existsSync(td)) {
    for (const key of readdirSync(td).sort()) {
      const files = readdirSync(join(td, key))
        .filter((f) => /^named-\d+\.json$/.test(f))
        .sort((a, b) => parseInt(a.slice(6)) - parseInt(b.slice(6)));
      if (files.length) traces.push({ id: key, snapshots: files.map((f) => readJson(join(td, key, f))) });
    }
  }
  const def = { id: m.id, title: m.title, rules, facts: factNames(rules), config: machineConfig(rules), cases, traces };
  writeFileSync(join(out, `${m.id}.json`), JSON.stringify(def));
  index.push({
    id: m.id,
    title: m.title,
    states: rules.states.length,
    rules: rules.layers.reduce((a, l) => a + l.rules.length, 0),
    cases: cases.length,
    traces: traces.length,
  });
  console.log(
    `machines: ${m.id}: ${rules.states.length} states, ${def.facts.length} facts, ` +
      `${cases.filter((c) => c.supported).length}/${cases.length} cases, ${traces.length} traces`,
  );
}
writeFileSync(join(out, 'index.json'), JSON.stringify({ machines: index }, null, 2) + '\n');
