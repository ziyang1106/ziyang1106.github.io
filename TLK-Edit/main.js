(() => {
  const D = window.TLK_DATA;
  const M = 'media/';

  // ---------- lazy play/pause of every video near the viewport ----------
  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target;
      if (e.isIntersecting) {
        if (!v.src && v.dataset.src) { v.src = v.dataset.src; }
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    }
  }, { rootMargin: '200px 0px' });
  const watch = (v) => { io.observe(v); return v; };

  // ---------- canvas before/after slider over a stacked (input top / output bottom) video ----------
  function makeSlider(el, item, labels = ['Input', 'TLK-Edit (4K)'], start = 0.5) {
    el.style.backgroundImage = `url(${M}gallery/${item.id}.jpg)`;
    const cv = document.createElement('canvas');
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none' });
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.dataset.src = `${M}gallery/${item.id}.mp4`;
    const bar = document.createElement('div'); bar.className = 'bar';
    const knob = document.createElement('div'); knob.className = 'knob'; knob.textContent = '‹ ›';
    const l = document.createElement('div'); l.className = 'lab l'; l.textContent = labels[0];
    const r = document.createElement('div'); r.className = 'lab r'; r.textContent = labels[1];
    el.append(cv, v, bar, knob, l, r);
    const ctx = cv.getContext('2d');
    let split = start, ready = false, raf = 0;

    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.min(1920, Math.round(el.clientWidth * dpr));
      cv.height = Math.round(cv.width * 9 / 16);
      draw();
    }
    function draw() {
      const x = split * 100 + '%';
      bar.style.left = x; knob.style.left = x;
      if (!ready) return;
      const W = cv.width, H = cv.height, sx = Math.round(split * W);
      ctx.drawImage(v, 0, 0, 1920, 1080, 0, 0, W, H);
      if (sx < W) ctx.drawImage(v, 1920 * sx / W, 1080, 1920 * (W - sx) / W, 1080, sx, 0, W - sx, H);
    }
    function loop() {
      draw();
      raf = v.paused ? 0 : requestAnimationFrame(loop);
    }
    v.addEventListener('loadeddata', () => { ready = true; draw(); });
    v.addEventListener('play', () => { if (!raf) raf = requestAnimationFrame(loop); });
    v.addEventListener('seeked', draw);

    function setFrom(ev) {
      const b = el.getBoundingClientRect();
      split = Math.max(0, Math.min(1, (ev.clientX - b.left) / b.width));
      if (v.paused || !raf) draw();
    }
    let dragging = false;
    el.addEventListener('pointerdown', (e) => { dragging = true; el.setPointerCapture(e.pointerId); setFrom(e); });
    el.addEventListener('pointermove', (e) => { if (dragging || e.pointerType === 'mouse') setFrom(e); });
    el.addEventListener('pointerup', () => { dragging = false; });
    el.addEventListener('pointercancel', () => { dragging = false; });

    new ResizeObserver(size).observe(el);
    watch(v);
    return { video: v, set: (s) => { split = s; draw(); } };
  }

  function cropVideo(item) {
    const w = document.createElement('div'); w.className = 'cropwrap';
    w.innerHTML = '<div class="crop-labels"><span>Input · 4K crop</span><span>TLK-Edit · 4K crop</span></div>';
    const v = document.createElement('video');
    Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'none' });
    v.setAttribute('muted', ''); v.setAttribute('playsinline', '');
    v.dataset.src = `${M}gallery/${item.id}_crop.mp4`;
    w.append(v);
    watch(v);
    return w;
  }

  // ---------- shrink a prompt's font until it fits on one line ----------
  function fitLine(span) {
    const fit = () => {
      span.style.fontSize = ''; span.style.whiteSpace = '';
      let px = parseFloat(getComputedStyle(span).fontSize);
      const min = 13.5;
      while (span.scrollWidth > span.clientWidth + 1 && px > min) { px -= 0.5; span.style.fontSize = px + 'px'; }
      // still too long: keep it readable and complete, wrap instead of truncating
      if (span.scrollWidth > span.clientWidth + 1) { span.style.fontSize = ''; span.style.whiteSpace = 'normal'; }
    };
    new ResizeObserver(fit).observe(span);
    span.addEventListener('refit', () => requestAnimationFrame(fit));
    if (document.fonts) document.fonts.ready.then(fit);
    return span;
  }

  // ---------- hero ----------
  const hero = makeSlider(document.getElementById('hero-slider'), D.hero);
  const hp = document.getElementById('hero-prompt'); hp.textContent = hp.title = D.hero.prompt; fitLine(hp);
  const hc = document.getElementById('hero-crop');
  hc.dataset.src = `${M}gallery/${D.hero.id}_crop.mp4`;
  watch(hc);
  // one gentle sweep so visitors see it is draggable
  (function sweep() {
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 2200);
      hero.set(0.5 + 0.3 * Math.sin(k * Math.PI * 2) * (1 - k));
      if (k < 1) requestAnimationFrame(step);
    };
    setTimeout(() => requestAnimationFrame(step), 900);
  })();

  // ---------- gallery ----------
  const CATS = [
    ['add', 'Add'], ['remove', 'Remove'], ['background', 'Background'],
    ['weather', 'Weather'], ['style', 'Style'], ['material', 'Material'],
  ];
  // every category listed in order (user 12-07: no tabs); videos load lazily as they near the viewport
  const list = document.getElementById('gallery-list');
  for (const [cat, name] of CATS) {
    const items = D.gallery.filter((g) => g.cat === cat);
    if (!items.length) continue;
    const grp = document.createElement('div'); grp.className = 'gal-group'; grp.id = `tab-${cat}`;
    const h = document.createElement('h3'); h.textContent = name; grp.append(h);
    const grid = document.createElement('div'); grid.className = 'grid'; grp.append(grid);
    list.append(grp);
    for (const item of items) {
      const card = document.createElement('div'); card.className = 'card';
      const s = document.createElement('div'); s.className = 'slider';
      card.append(s);
      grid.append(card);
      // start with the divider left of the crop region so the edit shows on our side
      makeSlider(s, item, undefined, Math.max(0.15, Math.min(0.85, item.box[0] / 3840 - 0.04)));
      const p = document.createElement('p'); p.className = 'prompt-line';
      const t = document.createElement('span'); t.textContent = item.prompt; t.title = item.prompt; p.append(t);
      card.append(p); fitLine(t);
      card.append(cropVideo(item));
    }
  }

  // ---------- comparison ----------
  fitLine(document.getElementById('compare-prompt'));
  const chips = document.getElementById('compare-chips');
  const full = document.querySelector('#cmp-full video');
  const crop = document.querySelector('#cmp-crop video');
  watch(full); watch(crop);
  function labels(host, c, withBox) {
    host.innerHTML = '';
    c.methods.forEach((m, i) => {
      const d = document.createElement('div');
      if (m.startsWith('TLK-Edit')) d.className = 'ours';
      const s = document.createElement('span'); s.textContent = m; d.append(s);
      if (withBox) {
        const [x, y, w, h] = c.box, b = document.createElement('i');
        Object.assign(b.style, { left: x / 38.4 + '%', top: y / 21.6 + '%', width: w / 38.4 + '%', height: h / 21.6 + '%' });
        d.append(b);
      }
      host.append(d);
    });
  }
  function showCmp(i) {
    const c = D.compare[i];
    for (const b of chips.children) b.setAttribute('aria-selected', String(+b.dataset.i === i));
    const cp = document.getElementById('compare-prompt'); cp.textContent = cp.title = c.prompt; cp.dispatchEvent(new Event('refit'));
    labels(document.querySelector('#cmp-full .cmp-labels'), c, true);
    labels(document.querySelector('#cmp-crop .cmp-labels'), c, false);
    full.poster = `${M}compare/${c.id}.jpg`;
    full.src = full.dataset.src = `${M}compare/${c.id}_full.mp4`;
    crop.src = crop.dataset.src = `${M}compare/${c.id}_crop.mp4`;
    full.play().catch(() => {}); crop.play().catch(() => {});
  }
  // keep the crop grid in step with the full grid
  setInterval(() => {
    if (!full.paused && crop.readyState > 1 && Math.abs(crop.currentTime - full.currentTime) > 0.08) crop.currentTime = full.currentTime;
  }, 500);
  D.compare.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.dataset.i = i;
    b.innerHTML = `<img src="${M}compare/${c.id}.jpg" alt="">${c.label}`;
    b.onclick = () => showCmp(i);
    chips.append(b);
  });
  if (D.compare.length < 2) chips.hidden = true;   // one case: no switcher
  showCmp(0);


  // ---------- bibtex ----------
  document.getElementById('copy-bib').onclick = (e) => {
    navigator.clipboard.writeText(document.getElementById('bib-text').textContent).then(() => {
      e.target.textContent = 'Copied'; setTimeout(() => (e.target.textContent = 'Copy'), 1500);
    }).catch(() => {   // clipboard refused (e.g. sandboxed viewer): select the text so it can be copied by hand
      const r = document.createRange(); r.selectNodeContents(document.getElementById('bib-text'));
      const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
      e.target.textContent = 'Press Ctrl/Cmd+C'; setTimeout(() => (e.target.textContent = 'Copy'), 2500);
    });
  };
})();
