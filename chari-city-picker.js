(() => {
  const clean = value => value.replace(/\p{Nd}/gu, '');
  const key = value => value.normalize('NFKC').toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[’ʼ]/g, "'").trim().replace(/\s+/g, ' ');
  let places;
  async function getPlaces() {
    if (!places) places = fetch('/by-places.json?v=1')
      .then(response => { if (!response.ok) throw Error('Could not load places'); return response.json(); })
      .then(rows => rows.map(([name, ...aliases]) => [name, [name, ...aliases].map(key)]))
      .catch(() => { places = undefined; return []; });
    return places;
  }

  window.CHARI_CITY_PICKER = (input, list) => {
    let names = [], selected = -1, seq = 0, composing = false;
    function close() {
      ++seq;
      names = [];
      selected = -1;
      input.removeAttribute('aria-activedescendant');
      input.setAttribute('aria-expanded', 'false');
      list.hidden = true;
      list.replaceChildren();
    }
    function choose(index) {
      if (!names[index]) return;
      input.value = names[index];
      close();
    }
    function select(index) {
      selected = index;
      const option = list.children[index];
      Array.from(list.children).forEach((row, i) => row.setAttribute('aria-selected', String(i === index)));
      input.setAttribute('aria-activedescendant', option.id);
      option.scrollIntoView({block:'nearest'});
    }
    async function update() {
      if (composing || document.activeElement !== input) return;
      const q = key(input.value);
      close();
      if (!/\p{L}/u.test(q)) return;
      const current = seq;
      const rows = await getPlaces();
      if (current !== seq || composing || document.activeElement !== input) return;
      const exact = [], prefix = [], partial = [];
      for (const [name, aliases] of rows) {
        const bucket = aliases.includes(q) ? exact : aliases.some(n => n.startsWith(q)) ? prefix : aliases.some(n => n.includes(q)) ? partial : null;
        if (bucket && bucket.length < 8) bucket.push(name);
      }
      names = [...exact, ...prefix, ...partial].slice(0, 8);
      if (!names.length) return;
      list.replaceChildren(...names.map((name, i) => {
        const option = document.createElement('li');
        option.id = list.id + '-' + i;
        option.setAttribute('role','option');
        option.setAttribute('aria-selected','false');
        option.dataset.index = String(i);
        option.textContent = name;
        return option;
      }));
      list.hidden = false;
      input.setAttribute('aria-expanded','true');
    }
    function sanitize() {
      const current = input.value;
      const normalized = clean(current);
      if (current === normalized) return;
      const start = input.selectionStart, end = input.selectionEnd;
      input.value = normalized;
      if (start !== null && end !== null) input.setSelectionRange(clean(current.slice(0,start)).length,clean(current.slice(0,end)).length);
    }
    input.addEventListener('beforeinput', event => {
      if (!event.isComposing && event.inputType === 'insertText' && event.data && clean(event.data) === '') event.preventDefault();
    });
    input.addEventListener('compositionstart', () => { composing = true; close(); });
    input.addEventListener('compositionend', () => { composing = false; sanitize(); void update(); });
    input.addEventListener('input', () => { if (!composing) { sanitize(); void update(); } });
    input.addEventListener('focus', () => { void getPlaces(); if (input.value) void update(); });
    input.addEventListener('blur', close);
    input.addEventListener('keydown', event => {
      if (event.isComposing || list.hidden) return;
      if (event.key === 'Escape') {event.preventDefault(); close();}
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        select(selected === -1 ? (event.key === 'ArrowDown' ? 0 : names.length - 1) : (selected + (event.key === 'ArrowDown' ? 1 : -1) + names.length) % names.length);
      }
      if (event.key === 'Enter' && selected >= 0) { event.preventDefault(); choose(selected); }
    });
    list.addEventListener('mousedown', event => { if (event.target.closest('[role=option]')) event.preventDefault(); });
    list.addEventListener('click', event => {
      const option = event.target.closest('[role=option]');
      if (option) choose(Number(option.dataset.index));
    });
    return close;
  };
})();
