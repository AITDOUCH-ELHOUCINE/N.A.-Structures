/* Markets: a map of the regions, drawn from public map data. It follows the list as the page scrolls. */
(() => {
  const wrap = document.querySelector('.kt-map');
  if (!wrap) return;
  const load = src => new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.crossOrigin = 'anonymous'; s.onload = ok; s.onerror = no; document.head.append(s); });
  const REGIONS = [['Connecticut', 'Maine', 'Massachusetts', 'New Hampshire', 'Rhode Island', 'Vermont', 'New York'], ['Michigan', 'Ohio'], ['Colorado'], ['California']];
  const FROM = [-71.18, 46.8]; // Levis
  const CENTRES = [[-72.5, 43.3], [-84.5, 41.6], [-105.5, 39], [-120, 37]];
  let started = false;
  const start = async () => {
    if (started) return; started = true;
    try {
      await load('https://cdn.jsdelivr.net/npm/d3@7.8.5/dist/d3.min.js');
      await load('https://cdn.jsdelivr.net/npm/topojson-client@3.1.0/dist/topojson-client.min.js');
      const [us, world] = await Promise.all([fetch('https://cdn.jsdelivr.net/npm/us-atlas@3.0.1/states-10m.json').then(r => r.json()), fetch('https://cdn.jsdelivr.net/npm/world-atlas@2.0.2/countries-110m.json').then(r => r.json())]);
      const states = topojson.feature(us, us.objects.states).features, countries = topojson.feature(world, world.objects.countries).features;
      const W = 900, H = 620;
      const projection = d3.geoAlbers().rotate([96, 0]).center([0, 49]).parallels([40, 62]).scale(1000).translate([W / 2 + 40, H / 2 + 40]), path = d3.geoPath(projection);
      const svg = d3.select(wrap).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('role', 'img').attr('aria-label', 'Map of the United States and Canada with the regions served');
      svg.append('g').selectAll('path').data(countries.filter(c => ['Canada', 'Mexico'].includes(c.properties.name))).join('path').attr('d', path).attr('class', d => 'land' + (d.properties.name === 'Canada' ? ' ca' : ''));
      svg.append('g').selectAll('path').data(states).join('path').attr('d', path).attr('class', 'land');
      const hits = REGIONS.map(names => svg.append('g').selectAll('path').data(states.filter(s => names.includes(s.properties.name))).join('path').attr('d', path).attr('class', 'hit'));
      const from = projection(FROM);
      const arcs = CENTRES.map(c => { const to = projection(c), mid = [(from[0] + to[0]) / 2, Math.min(from[1], to[1]) - 70 - Math.abs(from[0] - to[0]) * 0.08]; return svg.append('path').attr('d', `M${from}Q${mid} ${to}`).attr('class', 'arc'); });
      const pin = (name, c) => { const [x, y] = projection(c); const g = svg.append('g').attr('class', 'pin').attr('transform', `translate(${x},${y})`); g.append('circle').attr('r', 5); g.append('circle').attr('class', 'ring').attr('r', 8); g.append('text').attr('x', 14).attr('y', 4).text(name); };
      pin('Lévis, Québec', FROM); pin('Ontario', [-81, 43]);
      const items = [...document.querySelectorAll('.kt-map-story li')];
      const show = () => { const i = items.findIndex(li => li.classList.contains('on')); hits.forEach((h, k) => h.classed('on', k === i)); arcs.forEach((a, k) => a.classed('on', k === i)); };
      const watcher = new MutationObserver(show);
      items.forEach(li => watcher.observe(li, { attributes: true, attributeFilter: ['class'] }));
      show();
    } catch (error) { wrap.classList.add('fail'); }
  };
  new IntersectionObserver(([e], w) => { if (e.isIntersecting) { w.disconnect(); start(); } }, { rootMargin: '80% 0px' }).observe(wrap);
})();
