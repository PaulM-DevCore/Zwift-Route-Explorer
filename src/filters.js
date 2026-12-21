/** Search, filters and sorting; independent of DOM state. */
export const clean = text => text.toLowerCase().normalize('NFD')
  .replace(/[\u0300-\u036f'’]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
const featured = ['watopias-waistband','sand-and-sequoias','road-to-sky','island-outskirts',
  'volcano-flat','quatch-quest','downtown-titans','hilly-route'];
export const prepareRoutes = (routes, worlds) => routes.map(r => ({
  ...r,
  q: clean([r.n, worlds[r.w], ...r.seg.map(s => s[0])].join(' ')),
  rank: featured.includes(r.k) ? featured.indexOf(r.k) : 100 + Number(r.run) * 2 + Number(r.event)
}));
export const blank = () => ({w:'', d:null, e:null, sport:'', free:false, hide:false, maps:false});
export const sorts = {
  'Featured': (a,b) => a.rank-b.rank,
  'Name A–Z': () => 0,
  'Shortest': (a,b) => a.d-b.d,
  'Longest': (a,b) => b.d-a.d,
  'Least climbing': (a,b) => a.e-b.e,
  'Most climbing': (a,b) => b.e-a.e
};
export function filterRoutes(routes, {prefs, view, filters, query, order}) {
  const f = filters, terms = clean(query).split(' ');
  return routes.filter(r =>
    (view === 'all' || prefs[view].includes(r.k)) &&
    (!f.w || r.w === f.w) &&
    (!f.sport || r.run === (f.sport === 'run')) &&
    (!f.free || !r.event) && (!f.maps || r.thumb) &&
    (!f.hide || !prefs.done.includes(r.k)) &&
    ['e','d'].every(k => !f[k] || (r[k] >= f[k].lo && r[k] < f[k].hi)) &&
    terms.every(t => r.q.includes(t))
  ).sort((a,b) => (sorts[order] || sorts.Featured)(a,b) || a.n.localeCompare(b.n,'en',{numeric:true}));
}
