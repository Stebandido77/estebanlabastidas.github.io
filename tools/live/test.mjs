// node tools/live/test.mjs — no network; every private-looking value here is invented.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import vm from 'node:vm';
import { build, render } from './build.mjs';
import { checkMilestones, checkProjects } from './rules.mjs';

const ROOT = new URL('../../', import.meta.url);
const read = p => readFileSync(new URL(p, ROOT), 'utf8');
const real = { projects: JSON.parse(read('data/live/projects.json')), milestones: JSON.parse(read('data/live/milestones.json')) };
let n = 0;
const test = async (name, fn) => { await fn(); n++; console.log('✓', name); };

const P = [
  { id: 'demo-lib', name: 'demo', repo: 'demo-lib', pypi: 'demo-lib', no: '07' },
  { id: 'demo-card', name: 'Demo card', repo: 'demo-card', title: 'Demo & card — test', category: 'oss', tags: 'A · B', summary: 'An invented project used only by this test.' },
];
const M = [{ date: '2026-11', project: 'demo-card', text: 'An invented milestone used only by this test.', url: 'https://github.com/Stebandido77/demo-card' }];
const repo = (name, over = {}) => ({ private: false, visibility: 'public', full_name: `Stebandido77/${name}`, description: 'PRIVATE-DESCRIPTION', ...over });
const net = (over = {}) => async url => {
  for (const [k, v] of Object.entries(over)) if (url.endsWith(k)) { if (v instanceof Error) throw v; return v; }
  if (url.includes('/commits?')) return [{ commit: { committer: { date: '2026-12-03T10:00:00Z' }, message: 'PRIVATE-MESSAGE', author: { email: 'someone@example.com' } } }];
  if (url.startsWith('https://pypi.org/')) return { info: { version: '2.1.3' }, releases: {
    '2.0.0': [{ upload_time: '2026-10-01T00:00:00' }], '2.1.0': [{ upload_time: '2027-01-05T00:00:00' }], '2.1.3': [{ upload_time: '2027-01-09T00:00:00' }], '2.2.0rc1': [{ upload_time: '2027-01-10T00:00:00' }] } };
  return repo(url.split('/').pop());
};
const page = live => {
  const w = { DATA: undefined }, ctx = vm.createContext({ window: w, URL, console: { warn: m => { w.warned = m; } } });
  vm.runInContext(read('assets/data/content.js'), ctx);
  const before = JSON.stringify(w.DATA);
  if (typeof live === 'string') vm.runInContext(live, ctx);
  vm.runInContext(read('js/live.js'), ctx);
  return { D: w.DATA, before, warned: w.warned };
};

await test('the real lists pass the rules', () => { checkProjects(real.projects); checkMilestones(real.milestones, real.projects); });

await test('only public facts come out: no description, commit message or author', async () => {
  const live = await build(P, M, net());
  assert.deepEqual(live.projects[0], { ...P[0], updated: '2026-12', version: '2.1.3' });
  assert.deepEqual(live.projects[1], { ...P[1], updated: '2026-12' });
  assert(!/PRIVATE|example\.com/.test(render(live)));
});

await test('a repo that is private, renamed or gone takes its card and its milestones with it', async () => {
  for (const r of [null, repo('demo-card', { private: true }), repo('demo-card', { visibility: 'internal' }), repo('other-name'), {}]) {
    const live = await build(P, M, net({ '/demo-card': r }));
    assert.deepEqual(live.projects.map(p => p.id), ['demo-lib']);
    assert(!live.milestones.some(m => m.project === 'demo-card'));
  }
});

await test('if a source fails, the build stops instead of writing half a page', async () => {
  await assert.rejects(build(P, M, net({ '/demo-card': new Error('HTTP 500') })));
  await assert.rejects(build(P, M, net({ '/json': new Error('HTTP 503') })));
});

await test('new x.y.0 versions become milestones; patches, old ones and those told by hand do not', async () => {
  const auto = l => l.milestones.filter(m => m.project === 'demo-lib');
  const live = await build(P, M, net());
  assert.deepEqual(auto(live), [{ date: '2027-01', project: 'demo-lib', text: 'demo 2.1.0 released on PyPI.', url: 'https://pypi.org/project/demo-lib/' }]);
  assert.equal(live.milestones[0].project, 'demo-lib');
  const hand = { date: '2027-01', project: 'demo-lib', text: 'demo 2.1.0: an invented description.', url: 'https://pypi.org/project/demo-lib/' };
  assert.deepEqual(auto(await build(P, [hand, ...M], net())), [hand]);
});

await test('closed by default: unlisted projects, extra fields, other links and odd text are refused', () => {
  const bad = (over, why) => assert.throws(() => checkMilestones([{ ...M[0], ...over }], P), why);
  bad({ project: 'secret-project' }, /not on the list/);
  bad({ note: 'internal' }, /unknown field/);
  bad({ date: '2026-13' }, /YYYY-MM/);
  bad({ text: 'Write to someone@example.com for the file.' }, /email/);
  bad({ text: 'Call me at +57 300 000 0000 for the file.' }, /phone/);
  bad({ text: 'An invented <img src=x onerror=alert(1)> milestone.' }, /markup/);
  bad({ text: 'An invented milestone with \u202e hidden text.' }, /control/);
  bad({ text: 'x'.repeat(221) }, /longer/);
  for (const url of ['http://github.com/Stebandido77/demo-card', 'https://github.com/Stebandido77/another-repo', 'https://github.com/Stebandido77/demo-card-private', 'https://example.com/x',
    'https://github.com/Stebandido77/demo-card?token=abc', 'https://user:pw@github.com/Stebandido77/demo-card', 'https://github.com/Stebandido77/demo-card/../other', 'https://pypi.org/project/demo-lib/', 'javascript:alert(1)', 'https://constructor/x'])
    bad({ url }, /link/);
  assert.throws(() => checkProjects([{ ...P[1], area: 'work' }]), /unknown field/);
  assert.throws(() => checkProjects([P[0], P[0]]), /repeated/);
});

await test('the page merges it: status, cards with the next number, milestones in order', async () => {
  const base = page().D, { D, warned } = page(render(await build(P, M, net())));
  assert.equal(warned, undefined);
  assert.equal(D.projects.length, base.projects.length + 1);
  assert(D.projects.find(p => p.no === '№ 07').b.includes('Updated DEC 2026 · v2.1.3 on PyPI'));
  const added = D.projects.at(-1), no = String(base.projects.length + 1).padStart(2, '0');
  assert.equal(added.no, `№ ${no}`); assert.equal(added.t, 'Demo &amp; card — test'); assert.equal(D.projectCategories[no], 'oss');
  assert.deepEqual([...D.chron.slice(0, 3)].map(c => c.d), ['JAN 2027', 'NOV 2026', base.chron[0].d]);
  assert.equal(D.chron.length, base.chron.length + 2);
  assert(D.elia.intents.find(i => i.id === 'list_projects').a.es.startsWith(`${D.projects.length} proyectos`));
});

await test('text can never become markup on the page', () => {
  const evil = { projects: [{ id: 'x', name: 'x', repo: 'x', title: '<b>t</b>', category: 'oss', tags: 't', summary: '<img src=x>', updated: '2026-12' }],
    milestones: [{ date: '2026-12', project: 'x', text: '<script>1</script>', url: 'https://github.com/"onclick="x' }] };
  const { D } = page('window.LIVE = ' + JSON.stringify(evil));
  assert(!/<b>|<img/.test(D.projects.at(-1).t + D.projects.at(-1).b)); assert(!D.chron[0].b.includes('<script>')); assert(!D.chron[0].b.includes('"onclick'));
});

await test('without live.js, or with a broken one, the page is exactly content.js', () => {
  for (const live of [undefined, 'window.LIVE = {}', 'window.LIVE = {projects: [], milestones: [{date: "2026-12", text: "x", url: "javascript:1"}]}']) {
    const { D, before } = page(live);
    assert.equal(JSON.stringify(D), before);
  }
});

await test('the published live.js matches the lists', () => {
  if (!existsSync(new URL('assets/data/live.js', ROOT))) return;
  const w = {}; vm.runInNewContext(read('assets/data/live.js'), { window: w });
  const ids = new Set(real.projects.map(p => p.id));
  assert(w.LIVE.projects.every(p => ids.has(p.id)));
  const { warned } = page(read('assets/data/live.js')); assert.equal(warned, undefined);
});

console.log(`${n} tests passed`);
