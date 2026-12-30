/* Adds what changes by itself (assets/data/live.js) to the fixed content (assets/data/content.js) before the apps
   read it: new project cards, "Updated …" on each public project and milestones in Activity. If live.js is missing
   or broken, the site stays exactly as content.js says. Everything from live.js is text, never markup. */
(() => {
const D = window.DATA, L = window.LIVE;
if (!D || !L) return;
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const MON = ['JAN','FEB','MAR','APR','MAY','JUN','JUL','AUG','SEP','OCT','NOV','DEC'];
const month = ym => { const [y, m] = ym.split('-'); return `${MON[m - 1]} ${y}`; };
const link = (url, label) => { if (!/^https:\/\//.test(url)) throw new Error('bad link'); return `<a href="${esc(url)}" rel="noopener" target="_blank">${esc(label)} ↗</a>`; };
const SITES = {'github.com':'GitHub', 'pypi.org':'PyPI', 'papers.ssrn.com':'SSRN', 'www.kaggle.com':'Kaggle', 'x.com':'X', 'www.linkedin.com':'LinkedIn'};
const site = url => { const h = new URL(url).hostname; return SITES[h] || (/substack\.com$/.test(h) ? 'Substack' : 'Open'); };
try {
  const projects = D.projects.map(p => ({...p})), cats = {...D.projectCategories};
  let last = Math.max(...projects.map(p => +p.no.replace(/\D/g, '')));
  for (const p of L.projects) {
    const facts = [p.updated && `Updated ${month(p.updated)}`, p.version && `v${p.version} on PyPI`].filter(Boolean).map(esc);
    const old = p.no && projects.find(x => x.no.replace(/\D/g, '') === p.no);
    if (old) { if (facts.length) old.b += `<span class="upd">${facts.join(' · ')}</span>`; continue; }
    if (p.no) continue;
    const no = String(++last).padStart(2, '0');
    if (p.repo) facts.push(link(`https://github.com/Stebandido77/${p.repo}`, 'GitHub'));
    if (p.site) facts.push(link(p.site, 'Open'));
    projects.push({no: `№ ${no}`, t: esc(p.title), tags: p.tags, b: `${esc(p.summary)}<span class="upd">${facts.join(' · ')}</span>`});
    cats[no] = p.category;
  }
  const at = d => { const [m, y] = d.split(' '); return y * 12 + MON.indexOf(m); };
  const news = L.milestones.map(m => ({d: month(m.date), b: `${esc(m.text)} ${link(m.url, site(m.url))}`}));
  const chron = [...news, ...D.chron].map((c, i) => [c, i]).sort((a, b) => at(b[0].d) - at(a[0].d) || a[1] - b[1]).map(x => x[0]);
  D.projects = projects; D.projectCategories = cats; D.chron = chron;
  /* EL·IA lists the projects from the same data, so its answer never falls behind */
  const it = D.elia && D.elia.intents.find(i => i.id === 'list_projects');
  if (it) {
    const plain = t => t.replace(/<span[^>]*>.*?<\/span>/g, '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').split(' — ')[0].trim();
    const of = c => projects.filter(p => cats[p.no.replace(/\D/g, '')] === c).map(p => plain(p.t)).join(', ');
    it.a = {es: `${projects.length} proyectos en tres grupos. Banca y mercados: ${of('markets')}. Investigación: ${of('research')}. Productos y código abierto: ${of('oss')}.`,
      en: `${projects.length} projects in three groups. Banking and markets: ${of('markets')}. Research: ${of('research')}. Products and open source: ${of('oss')}.`};
  }
} catch (e) { console.warn('live.js ignored:', e.message); }
})();
