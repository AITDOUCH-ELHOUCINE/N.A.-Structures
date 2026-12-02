/* Centres the last row of a card grid when it is not full (e.g. 3 cards on top, 1 below). */
(() => {
  const changed = new Map(); // element -> original style attributes

  const restore = () => {
    changed.forEach((styles, el) => {
      styles.forEach(([node, style]) => style === null ? node.removeAttribute('style') : node.setAttribute('style', style));
    });
    changed.clear();
  };

  const centre = () => {
    restore();
    document.querySelectorAll('section div, footer div').forEach(grid => {
      const css = getComputedStyle(grid);
      if (css.display !== 'grid') return;
      const items = [...grid.children].filter(c => {
        const s = getComputedStyle(c);
        return s.display !== 'none' && s.position !== 'absolute' && !['STYLE', 'SCRIPT', 'LINK'].includes(c.tagName);
      });
      // Only even card grids: same column widths and no item spanning or placed by hand.
      const tracks = css.gridTemplateColumns.split(' ').map(parseFloat).filter(w => w > 1);
      const cols = tracks.length;
      if (cols < 2 || items.length <= cols || items.length % cols === 0) return;
      if (Math.max(...tracks) - Math.min(...tracks) > 1) return;
      if (items.some(c => { const s = getComputedStyle(c); return s.gridColumnStart !== 'auto' || s.gridColumnEnd !== 'auto' || s.gridRowEnd !== 'auto'; })) return;

      changed.set(grid, [grid, ...items].map(n => [n, n.getAttribute('style')]));
      const width = Math.floor(tracks[0] * 100) / 100;
      grid.style.display = 'flex';
      grid.style.flexWrap = 'wrap';
      grid.style.justifyContent = 'center';
      items.forEach(c => {
        c.style.boxSizing = 'border-box';
        c.style.flex = `0 0 ${width}px`;
        c.style.minWidth = '0';
      });
    });
  };

  centre();
  let timer;
  addEventListener('resize', () => { clearTimeout(timer); timer = setTimeout(centre, 150); });
})();
