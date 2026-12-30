// What may reach the page. Everything is closed by default: exact fields, listed projects, listed hosts.
// Imported by build.mjs and test.mjs. No dependencies.

export const OWNER = 'Stebandido77';
const CATEGORIES = ['markets', 'research', 'oss'];
const FIELDS = {
  known: ['id', 'name', 'repo', 'pypi', 'site', 'no'],
  card: ['id', 'name', 'repo', 'pypi', 'site', 'title', 'category', 'tags', 'summary'],
  milestone: ['date', 'project', 'text', 'url'],
};
const CONTROL = /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff]/;
const CONTACT = /[\w.+-]+@[\w-]+\.\w|\+?\d[\d ().-]{8,}\d/;

function plain(value, max, what) {
  if (typeof value !== 'string' || !value.trim()) throw new Error(`${what}: empty`);
  if (value.length > max) throw new Error(`${what}: longer than ${max}`);
  if (value !== value.trim() || CONTROL.test(value)) throw new Error(`${what}: control characters or outer spaces`);
  if (/[<>]/.test(value)) throw new Error(`${what}: markup is not allowed`);
  if (CONTACT.test(value)) throw new Error(`${what}: looks like an email or a phone number`);
}

function fields(o, allowed, what) {
  if (!o || typeof o !== 'object' || Array.isArray(o)) throw new Error(`${what}: not an object`);
  const extra = Object.keys(o).filter(k => !allowed.includes(k));
  if (extra.length) throw new Error(`${what}: unknown field ${extra.join(', ')}`);
}

/** The projects that may be on the page. One with `no` is already in content.js; the others bring their own card. */
export function checkProjects(list) {
  if (!Array.isArray(list)) throw new Error('projects: not a list');
  const seen = new Set();
  for (const p of list) {
    const what = `project ${p && p.id}`;
    fields(p, p && 'no' in p ? FIELDS.known : FIELDS.card, what);
    if (!/^[a-z0-9][a-z0-9-]{1,40}$/.test(p.id || '') || seen.has(p.id)) throw new Error(`${what}: bad or repeated id`);
    seen.add(p.id);
    plain(p.name, 60, `${what} name`);
    if (!p.repo && !p.site) throw new Error(`${what}: needs a public repo or site`);
    if ('repo' in p && !/^[\w.-]{1,100}$/.test(p.repo)) throw new Error(`${what}: bad repo`);
    if ('pypi' in p && !/^[a-z0-9-]{1,60}$/.test(p.pypi)) throw new Error(`${what}: bad pypi name`);
    if ('site' in p) { const u = new URL(p.site); if (u.protocol !== 'https:' || u.search || u.hash || u.username) throw new Error(`${what}: bad site`); }
    if ('no' in p) { if (!/^\d\d$/.test(p.no)) throw new Error(`${what}: bad number`); continue; }
    plain(p.title, 80, `${what} title`);
    plain(p.tags, 100, `${what} tags`);
    plain(p.summary, 420, `${what} summary`);
    if (!CATEGORIES.includes(p.category)) throw new Error(`${what}: bad category`);
  }
  return list;
}

const HOSTS = {
  'pypi.org': (u, p) => !!p.pypi && u.pathname.replace(/\/?$/, '/').startsWith(`/project/${p.pypi}/`),
  'github.com': (u, p) => !!p.repo && (u.pathname + '/').toLowerCase().startsWith(`/${OWNER}/${p.repo}/`.toLowerCase()),
  'papers.ssrn.com': u => u.pathname === '/sol3/papers.cfm' && /^\?abstract_id=\d+$/.test(u.search),
  'www.kaggle.com': () => true,
  'substack.com': u => u.pathname.startsWith('/@estebanlabastidas'),
  'estebanlabastidas.substack.com': () => true,
  'x.com': u => u.pathname.startsWith('/Stbandido_/'),
  'www.linkedin.com': u => u.pathname.startsWith('/posts/'),
};

export function checkMilestones(list, projects) {
  if (!Array.isArray(list)) throw new Error('milestones: not a list');
  const byId = new Map(projects.map(p => [p.id, p]));
  for (const m of list) {
    const what = `milestone ${m && m.project} ${m && m.date}`;
    fields(m, FIELDS.milestone, what);
    if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(m.date || '')) throw new Error(`${what}: date must be YYYY-MM`);
    const p = byId.get(m.project);
    if (!p) throw new Error(`${what}: project is not on the list`);
    plain(m.text, 220, `${what} text`);
    if (m.text.length < 20) throw new Error(`${what}: too short`);
    const u = new URL(m.url), own = p.site && u.origin === new URL(p.site).origin && !u.search;
    if (u.protocol !== 'https:' || u.username || u.password || u.port || u.hash || m.url.includes('%') || m.url.includes('..')) throw new Error(`${what}: bad link`);
    if (u.search && u.hostname !== 'papers.ssrn.com') throw new Error(`${what}: the link carries parameters`);
    if (!own && !(HOSTS[u.hostname] && Object.hasOwn(HOSTS, u.hostname) && HOSTS[u.hostname](u, p))) throw new Error(`${what}: link not allowed for this project`);
  }
  return list;
}
