(() => {
  const timers = new Map();
  const active = 'chari-is-scrolling';
  const idleDelay = 650;

  function hide(port) {
    port.classList.remove(active);
    clearTimeout(timers.get(port));
    timers.delete(port);
  }

  // Scroll events from both the page and nested panels, without changing input behavior.
  document.addEventListener('scroll', (event) => {
    const port = event.target === document ? document.documentElement : event.target;
    if (!(port instanceof Element)) return;

    port.classList.add(active);
    clearTimeout(timers.get(port));
    timers.set(port, setTimeout(() => hide(port), idleDelay));
  }, { capture: true, passive: true });

  window.addEventListener('pagehide', () => timers.forEach((_, port) => hide(port)));
})();
