(() => {
  const panel = document.querySelector('.field-hero .field-card');
  if (!panel) return;
  const redraw = () => {
    const { width: w, height: h } = panel.getBoundingClientRect();
    if (!w || !h) return;
    const r = Number.parseFloat(getComputedStyle(panel).getPropertyValue('--stamp-hole'));
    const step = r * 2.57;
    const p = value => Math.round(value * 100) / 100;
    const centers = length => {
      const count = Math.max(1, Math.floor((length - 3.3 * r) / step) + 1);
      return Array.from({length: count}, (_, i) => (length - (count - 1) * step) / 2 + i * step);
    };
    const xs = centers(w), ys = centers(h);
    const arc = (x, y) => `a ${r} ${r} 0 0 0 ${p(x)} ${p(y)}`;
    const edge = [
      ...xs.map(x => `H ${p(x-r)} ${arc(2*r,0)}`), `H ${p(w)}`,
      ...ys.map(y => `V ${p(y-r)} ${arc(0,2*r)}`), `V ${p(h)}`,
      ...xs.slice().reverse().map(x => `H ${p(x+r)} ${arc(-2*r,0)}`), 'H 0',
      ...ys.slice().reverse().map(y => `V ${p(y+r)} ${arc(0,-2*r)}`), 'Z'
    ].join(' ');
    panel.style.setProperty('--stamp-outline', `path("M 0 0 ${edge}")`);
  };
  redraw();
  if ('ResizeObserver' in window) new ResizeObserver(redraw).observe(panel);
  window.addEventListener('resize', redraw, {passive:true});
})();
