/* One partner panel is open at a time: the one under the pointer or holding the keyboard focus. */
(() => {
  const team = document.querySelector('.team');
  if (!team) return;
  const panels = [...team.querySelectorAll('.team-panel')];
  const open = panel => panels.forEach(p => p.classList.toggle('on', p === panel));
  panels.forEach(p => {
    p.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') open(p); });
    p.addEventListener('focus', () => open(p));
    // on a touch screen wider than a phone, the first tap opens the panel and the second follows the link
    p.addEventListener('click', e => { if (innerWidth > 900 && !p.classList.contains('on')) { e.preventDefault(); open(p); } });
  });
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
  team.classList.add('waiting');
  new IntersectionObserver(([entry], watcher) => {
    if (!entry.isIntersecting) return;
    team.classList.remove('waiting');
    watcher.disconnect();
  }, { threshold: 0.2 }).observe(team.querySelector('.team-row'));
})();
