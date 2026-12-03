/* ============================================
   BOTTLE MODE
   An opt-in easter egg. The homepage never loads this file: the nav's
   bottle button does (setupBottleMode in script.js), and the regular
   site stays the default everywhere.

   The site turns into a glass bottle full of drifting, glowing light.
   Shaking it (cursor back and forth, a phone's real motion, or the
   Shake button) pops the cork and floats one piece of work out as a
   short preview card, with a way to open it or shake again.

   The bottle's contents are read from the homepage itself (Explorations,
   Work and Writings), so anything added to the site joins the bottle
   with no extra work. The first piece out is always an artwork; after
   that the order is shuffled.

   How it's drawn: the glass is an SVG (crisp highlights, cheap), and
   everything inside it is one 2D canvas clipped to the bottle's inner
   shape. A WebGL scene could refract light through real glass, but it
   would weigh ten times more and fail more often on older phones.

   Accessibility (WCAG 2.1 AA): a labelled modal dialog with a focus
   trap, Escape to leave and focus returned to the button that opened
   it; a Shake button so nothing needs a gesture or motion (2.5.1,
   2.5.4), and phone shaking can be turned off; a Pause button for the
   drifting light (2.2.2), which starts paused with reduced motion; new pieces are announced to screen
   readers; text and controls meet contrast and 44px target sizes.
   ============================================ */

(function () {
  'use strict';

  // Bottle geometry, in the SVG's 200 x 360 viewBox. INNER is the
  // inside of the glass: the canvas is clipped to it.
  const VB_W = 200;
  const VB_H = 360;
  const OUTER = 'M86 48 L86 104 C86 134 30 146 30 186 L30 322 Q30 345 53 345 L147 345 Q170 345 170 322 L170 186 C170 146 114 134 114 104 L114 48 Z';
  const INNER = 'M91 52 L91 106 C91 140 36 152 36 190 L36 320 Q36 339 55 339 L145 339 Q164 339 164 320 L164 190 C164 152 109 140 109 106 L109 52 Z';
  const NECK_TOP = { x: 100, y: 30 };
  const PIVOT = { x: 100, y: 300 };   // the bottle rocks around its low body

  // Soft gold, lavender, sea glass, rose and white light
  const LIGHTS = ['255,226,160', '206,190,255', '160,240,226', '255,190,220', '255,255,255'];

  const reducedQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = window.matchMedia('(pointer: fine)').matches;

  let root, stage, vessel, glass, cork, canvas, ctx, cardSlot, card, live;
  let shakeBtn, pauseBtn, motionBtn, hintEl;
  let innerPath = null;
  let sprites = {};
  let returnFocusTo = null;
  let isOpen = false;
  let paused = false;       // drifting light paused (2.2.2, reduced motion)
  let busy = false;         // a piece is on its way out
  let raf = 0;
  let lastFrame = 0;
  let dpr = 1;

  // Contents
  let items = [];
  let bag = [];
  let firstOut = true;
  let lastItem = null;

  // Physics
  const wobble = { angle: 0, vel: 0, x: 0, vx: 0 };
  let energy = 0;
  let scriptedShake = null;  // the Shake button's pre-made shake
  let motes = [];
  let wisps = [];
  let sparkles = [];
  let tokens = [];
  let outside = [];          // burst and trail sparks, in screen space
  let trailUntil = 0;

  // Motion sensing
  let motionOn = false;
  let motionWanted = true;
  const peaks = [];
  let lastPeak = 0;

  // Cursor shaking
  const sweep = { x: null, dir: 0, travel: 0, flips: [] };


  /* ---------- Small helpers ---------- */

  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (list) => list[Math.floor(Math.random() * list.length)];
  // The system asks for less motion... (The site's own Motion toggle
  // starts off on every phone, so it isn't a choice made for the
  // bottle; turning bottle mode on is. Pause light is right there.)
  const systemCalm = () => reducedQuery.matches;
  // ...or the visitor paused the light here. Either way: no wobble,
  // no flight, the card simply fades in.
  const calm = () => paused || systemCalm();

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'text') node.textContent = v;
      else if (k === 'html') node.innerHTML = v;
      else node.setAttribute(k, v);
    });
    children.forEach(c => node.appendChild(c));
    return node;
  }

  function sentenceCase(text) {
    const t = (text || '').trim();
    return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
  }

  // Half the inside width of the bottle at height y (viewBox units)
  function halfWidth(y) {
    if (y < 106) return 9;
    if (y < 190) {
      const t = (y - 106) / 84;
      return 9 + t * t * (3 - 2 * t) * 55;
    }
    if (y > 322) {
      const t = Math.min(1, (y - 322) / 17);
      return 64 - t * t * 16;
    }
    return 64;
  }


  /* ---------- What's in the bottle ---------- */
  // Read from the homepage, so new work joins automatically. Commented
  // out (unpublished) writing isn't in the page, so it never shows.

  function collectItems() {
    const found = [];

    document.querySelectorAll('#explorations .exploration-trigger').forEach(trigger => {
      const label = trigger.querySelector('.card-label')?.textContent.trim() || 'Exploration';
      const photos = [...trigger.querySelectorAll('img[data-photo]')];
      const imgs = photos.length ? photos : [...trigger.querySelectorAll('img')].slice(0, 1);
      imgs.forEach(img => {
        const alt = img.getAttribute('alt') || label;
        // "Painting: a hummingbird at..." becomes kicker + title
        const parts = alt.split(':');
        const title = parts.length > 1 ? sentenceCase(parts.slice(1).join(':')) : sentenceCase(alt);
        found.push({
          kind: 'art',
          kicker: label === 'Paintings' ? 'Painting' : label,
          title,
          line: 'From Explorations, the paintings, sketches and photographs I make outside of product work.',
          image: img.getAttribute('src'),
          actionLabel: 'View in gallery',
          act: () => trigger.click(),
        });
      });
    });

    document.querySelectorAll('#work .project-card[href], #work .project-row[href]').forEach(link => {
      const isCard = link.classList.contains('project-card');
      const title = (isCard ? link.querySelector('h3') : link.querySelector('.project-row-name'))?.textContent.trim();
      if (!title) return;
      const sub = (isCard ? link.querySelector('.card-subtitle') : link.querySelector('.project-row-type'))?.textContent.trim();
      const line = (isCard ? link.querySelector('.card-impact li') : link.querySelector('.project-row-line'))?.textContent.trim();
      const img = link.querySelector('.project-thumb img');
      found.push({
        kind: 'case',
        kicker: sub ? `Case study · ${sub}` : 'Case study',
        title,
        line: line || '',
        image: img ? (img.currentSrc || img.getAttribute('src')) : null,
        actionLabel: 'Open project',
        href: link.getAttribute('href'),
      });
    });

    document.querySelectorAll('#writing .deck-card').forEach(cardEl => {
      const title = cardEl.querySelector('h3')?.textContent.trim();
      if (!title) return;
      const date = cardEl.querySelector('.writing-date')?.textContent.split('·')[0].trim();
      const tag = cardEl.querySelector('.tag')?.textContent.trim();
      const external = cardEl.dataset.external;
      const modalId = cardEl.dataset.modal;
      if (!external && !(modalId && document.getElementById(modalId))) return;
      found.push({
        kind: 'writing',
        kicker: ['Writing', tag, date].filter(Boolean).join(' · '),
        title,
        line: cardEl.querySelector('p')?.textContent.trim() || '',
        image: null,
        actionLabel: external ? 'Read on Medium' : 'Read',
        external,
        act: external
          ? null
          : () => { if (typeof window.openModal === 'function') window.openModal(modalId, cardEl); },
      });
    });

    return found;
  }

  // A shuffled bag: every piece comes out once before any repeats,
  // which feels more random to people than true randomness does.
  function nextItem() {
    if (firstOut) {
      firstOut = false;
      const art = items.find(i => i.kind === 'art');
      if (art) return art;
    }
    if (!bag.length) {
      bag = items.slice();
      for (let i = bag.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [bag[i], bag[j]] = [bag[j], bag[i]];
      }
      if (bag.length > 1 && bag[bag.length - 1] === lastItem) bag.unshift(bag.pop());
    }
    return bag.pop();
  }


  /* ---------- Building the overlay ---------- */

  function glassSVG() {
    return `
<svg class="bm-glass" viewBox="0 0 ${VB_W} ${VB_H}" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="bm-glass-body" x1="0" x2="1">
      <stop offset="0" stop-color="#BFF5E8" stop-opacity="0.34"/>
      <stop offset="0.16" stop-color="#BFF5E8" stop-opacity="0.12"/>
      <stop offset="0.5" stop-color="#E6FFF8" stop-opacity="0.03"/>
      <stop offset="0.84" stop-color="#BFF5E8" stop-opacity="0.1"/>
      <stop offset="1" stop-color="#9FE3D4" stop-opacity="0.36"/>
    </linearGradient>
    <linearGradient id="bm-streak" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/>
      <stop offset="0.2" stop-color="#FFFFFF" stop-opacity="0.55"/>
      <stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
    <linearGradient id="bm-base" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9FE3D4" stop-opacity="0.08"/>
      <stop offset="1" stop-color="#CFFFF3" stop-opacity="0.45"/>
    </linearGradient>
  </defs>
  <path d="${OUTER}" fill="url(#bm-glass-body)" stroke="#DFFFF7" stroke-opacity="0.55" stroke-width="1.6"/>
  <path d="${INNER}" fill="none" stroke="#FFFFFF" stroke-opacity="0.12" stroke-width="1"/>
  <path d="M40 330 Q100 346 160 330 L160 334 Q100 348 40 334 Z" fill="url(#bm-base)"/>
  <ellipse cx="100" cy="333" rx="44" ry="5" fill="none" stroke="#FFFFFF" stroke-opacity="0.22"/>
  <rect x="80" y="40" width="40" height="12" rx="5" fill="#CFFFF3" fill-opacity="0.22" stroke="#E9FFFA" stroke-opacity="0.6" stroke-width="1.4"/>
  <path d="M44 200 Q41 260 46 318" stroke="url(#bm-streak)" stroke-width="7" stroke-linecap="round" fill="none"/>
  <path d="M56 206 Q54 250 57 290" stroke="url(#bm-streak)" stroke-width="2" stroke-linecap="round" fill="none" opacity="0.7"/>
  <path d="M157 214 Q160 262 155 312" stroke="url(#bm-streak)" stroke-width="2.5" stroke-linecap="round" fill="none" opacity="0.55"/>
  <path d="M52 172 Q68 150 88 142" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="3" stroke-linecap="round" fill="none"/>
  <path d="M92 58 L92 100" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="2.5" stroke-linecap="round"/>
</svg>
<svg class="bm-cork" viewBox="0 0 ${VB_W} ${VB_H}" aria-hidden="true" focusable="false">
  <defs>
    <linearGradient id="bm-cork-fill" x1="0" x2="1">
      <stop offset="0" stop-color="#8C6239"/>
      <stop offset="0.45" stop-color="#C99A66"/>
      <stop offset="1" stop-color="#7A532F"/>
    </linearGradient>
  </defs>
  <g class="bm-cork-body">
    <path d="M85 44 L84 12 Q84 6 90 6 L110 6 Q116 6 116 12 L115 44 Z" fill="url(#bm-cork-fill)"/>
    <ellipse cx="100" cy="8" rx="15" ry="3" fill="#D8AE7C"/>
    <g fill="#5E3F22" opacity="0.55">
      <circle cx="92" cy="18" r="1"/><circle cx="104" cy="24" r="1.2"/><circle cx="97" cy="33" r="0.9"/>
      <circle cx="109" cy="15" r="0.8"/><circle cx="90" cy="38" r="1"/><circle cx="106" cy="38" r="0.8"/>
    </g>
  </g>
</svg>`;
  }

  function build() {
    root = el('div', {
      class: 'bottle-mode',
      role: 'dialog',
      'aria-modal': 'true',
      'aria-labelledby': 'bm-title',
      'aria-describedby': 'bm-hint',
      hidden: '',
    });

    const sky = el('div', { class: 'bm-sky', 'aria-hidden': 'true' });
    const stars = [];
    for (let i = 0; i < 90; i++) {
      stars.push(`${(Math.random() * 100).toFixed(2)}vw ${(Math.random() * 100).toFixed(2)}vh 0 ${Math.random() < 0.15 ? 1 : 0}px rgba(255,255,255,${rand(0.25, 0.8).toFixed(2)})`);
    }
    const starLayer = el('span', { class: 'bm-stars' });
    starLayer.style.boxShadow = stars.join(',');
    sky.appendChild(starLayer);

    canvas = el('canvas', { class: 'bm-canvas', 'aria-hidden': 'true' });

    hintEl = el('p', { class: 'bm-hint', id: 'bm-hint' });
    pauseBtn = el('button', { type: 'button', class: 'bm-btn bm-btn-ghost bm-pause', 'aria-pressed': 'false' });
    const closeBtn = el('button', { type: 'button', class: 'bm-btn bm-btn-ghost bm-close' });
    closeBtn.innerHTML = '<span>Back to site</span><svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true" focusable="false"><path d="M3 3l10 10M13 3L3 13" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';

    const bar = el('header', { class: 'bm-bar' }, [
      el('div', { class: 'bm-intro' }, [
        el('h2', { class: 'bm-title', id: 'bm-title', text: 'Bottle mode' }),
        hintEl,
      ]),
      el('div', { class: 'bm-bar-actions' }, [pauseBtn, closeBtn]),
    ]);

    vessel = el('div', { class: 'bm-vessel' });
    glass = el('div', { class: 'bm-bottle' });
    glass.innerHTML = glassSVG();
    cork = glass.querySelector('.bm-cork');
    vessel.appendChild(el('span', { class: 'bm-pool', 'aria-hidden': 'true' }));
    vessel.appendChild(glass);

    card = el('article', { class: 'bm-card', tabindex: '-1', 'aria-labelledby': 'bm-card-title' });
    card.innerHTML = `
      <figure class="bm-card-media" aria-hidden="true">
        <span class="bm-card-backdrop"></span>
        <img alt="" decoding="async">
        <span class="bm-card-quote">&ldquo;</span>
      </figure>
      <div class="bm-card-body">
        <p class="bm-card-kicker"></p>
        <h3 class="bm-card-title" id="bm-card-title"></h3>
        <p class="bm-card-line"></p>
        <div class="bm-card-actions">
          <span class="bm-open-slot"></span>
          <button type="button" class="bm-btn bm-btn-ghost bm-again">Shake again</button>
        </div>
      </div>`;
    cardSlot = el('div', { class: 'bm-card-slot', hidden: '' }, [card]);

    stage = el('div', { class: 'bm-stage' }, [vessel, cardSlot]);

    shakeBtn = el('button', { type: 'button', class: 'bm-btn bm-btn-primary bm-shake' });
    shakeBtn.innerHTML = '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M12 3l1.6 4.6L18 9l-4.4 1.4L12 15l-1.6-4.6L6 9l4.4-1.4z" fill="currentColor"/><path d="M18.5 14.5l.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7z" fill="currentColor"/></svg><span>Shake the bottle</span>';
    motionBtn = el('button', { type: 'button', class: 'bm-btn bm-btn-ghost bm-motion', hidden: '' });

    const controls = el('div', { class: 'bm-controls' }, [shakeBtn, motionBtn]);
    live = el('p', { class: 'bm-live', 'aria-live': 'polite', 'aria-atomic': 'true' });

    root.append(sky, canvas, bar, stage, controls, live);
    document.body.appendChild(root);

    ctx = canvas.getContext('2d');
    try { innerPath = new Path2D(INNER); } catch (e) { innerPath = null; }
    makeSprites();

    // Wiring
    closeBtn.addEventListener('click', close);
    pauseBtn.addEventListener('click', () => setPaused(!paused));
    shakeBtn.addEventListener('click', (e) => startScriptedShake(e.detail === 0));
    card.querySelector('.bm-again').addEventListener('click', (e) => startScriptedShake(e.detail === 0));
    motionBtn.addEventListener('click', onMotionButton);
    root.addEventListener('keydown', onKeydown);
    vessel.addEventListener('pointermove', onPointerMove);
    vessel.addEventListener('pointerleave', () => { sweep.x = null; sweep.flips.length = 0; });
    window.addEventListener('resize', sizeCanvas);
    reducedQuery.addEventListener?.('change', () => { if (isOpen) setPaused(systemCalm()); });
  }

  // Pre-drawn glow dots, one per colour: far cheaper than building a
  // gradient for every particle on every frame.
  function makeSprites() {
    LIGHTS.forEach(rgb => {
      const c = document.createElement('canvas');
      c.width = c.height = 64;
      const g = c.getContext('2d');
      const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      grad.addColorStop(0, 'rgba(255,255,255,1)');
      grad.addColorStop(0.12, `rgba(${rgb},0.95)`);
      grad.addColorStop(0.4, `rgba(${rgb},0.28)`);
      grad.addColorStop(1, `rgba(${rgb},0)`);
      g.fillStyle = grad;
      g.fillRect(0, 0, 64, 64);
      sprites[rgb] = c;
    });
  }

  function seed() {
    const small = window.innerWidth < 700;
    motes = [];
    for (let i = 0; i < (small ? 46 : 70); i++) {
      const y = rand(130, 334);
      const hw = halfWidth(y) - 4;
      motes.push({
        x: 100 + rand(-hw, hw), y, vx: 0, vy: 0,
        r: rand(0.6, 2.2), c: pick(LIGHTS), ph: rand(0, Math.PI * 2), sp: rand(0.5, 1.6),
      });
    }
    wisps = [];
    for (let i = 0; i < 5; i++) {
      wisps.push({ a: rand(0, Math.PI * 2), rx: rand(16, 44), ry: rand(20, 50), cy: rand(230, 290), r: rand(38, 70), c: LIGHTS[i % 4], sp: rand(0.08, 0.2), al: rand(0.1, 0.18) });
    }
    sparkles = [];
    outside = [];

    // A few pieces of the actual work drift inside, small and dim:
    // thumbnails for art and projects, rolled scrolls for writing.
    tokens = [];
    const withImages = items.filter(i => i.image);
    const picks = [
      ...withImages.filter(i => i.kind === 'art').slice(0, 3),
      ...withImages.filter(i => i.kind === 'case').slice(0, 2),
    ];
    picks.forEach(item => {
      const img = new Image();
      img.decoding = 'async';
      img.src = item.image;
      tokens.push(makeToken({ img }));
    });
    items.filter(i => i.kind === 'writing').slice(0, 3).forEach(() => tokens.push(makeToken({ scroll: true })));
  }

  function makeToken(extra) {
    const y = rand(200, 320);
    return Object.assign({
      x: 100 + rand(-40, 40), y, vx: 0, vy: 0, rot: rand(-0.6, 0.6), vr: rand(-0.25, 0.25),
      ph: rand(0, Math.PI * 2), w: rand(22, 28), h: 0,
    }, extra);
  }


  /* ---------- Open and close ---------- */

  function open(trigger, returnTarget) {
    if (isOpen) return;
    if (!root) build();
    items = collectItems();
    if (!items.length) return;
    seed();

    returnFocusTo = returnTarget || trigger || document.activeElement;
    isOpen = true;
    window.__bottleOpen = true;
    document.body.style.overflow = 'hidden';
    document.body.classList.add('bottle-mode-open');

    hintEl.textContent = hintText();
    setPaused(systemCalm());
    root.hidden = false;
    sizeCanvas();
    requestAnimationFrame(() => root.classList.add('is-open'));
    shakeBtn.focus();

    setupMotion();
    lastFrame = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    window.__bottleOpen = false;
    cancelAnimationFrame(raf);
    stopMotion();
    root.classList.remove('is-open');
    document.body.classList.remove('bottle-mode-open');
    document.body.style.overflow = '';
    const done = () => {
      root.hidden = true;
      resetCard();
    };
    if (calm()) done();
    else setTimeout(done, 400);
    if (returnFocusTo && typeof returnFocusTo.focus === 'function') returnFocusTo.focus();
  }

  function resetCard() {
    cardSlot.hidden = true;
    stage.classList.remove('has-card');
    shakeBtn.hidden = false;
    card.getAnimations?.().forEach(a => a.cancel());
    busy = false;
  }

  function hintText() {
    if (!finePointer) {
      return motionCapable()
        ? 'Shake your phone, or tap the button, to see what floats out.'
        : 'Tap the button, or swipe back and forth across the bottle, to see what floats out.';
    }
    return 'Sweep your cursor quickly back and forth over the bottle, or press the button, to see what floats out.';
  }

  function setPaused(next) {
    paused = next;
    pauseBtn.setAttribute('aria-pressed', String(paused));
    pauseBtn.textContent = paused ? 'Play light' : 'Pause light';
    root.classList.toggle('is-paused', paused);
    if (isOpen && paused) draw(performance.now());
  }

  // Keep Tab inside the dialog; Escape leaves bottle mode.
  function onKeydown(e) {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.key !== 'Tab') return;
    const focusable = [...root.querySelectorAll('button, a[href], [tabindex]:not([tabindex="-1"])')]
      .filter(n => !n.closest('[hidden]') && n.getClientRects().length);
    if (!focusable.length) return;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === card)) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }


  /* ---------- Shaking ---------- */

  // Cursor (or finger) sweeping back and forth over the bottle: four
  // changes of direction, each after a real sweep, within a second.
  function onPointerMove(e) {
    if (sweep.x === null) { sweep.x = e.clientX; return; }
    const dx = e.clientX - sweep.x;
    sweep.x = e.clientX;
    if (!dx) return;

    if (!calm()) {
      wobble.vel += dx * 0.0045;
      wobble.vx += dx * 1.4;
    }
    energy = Math.min(1, energy + Math.abs(dx) * 0.0016);

    const dir = Math.sign(dx);
    if (dir === sweep.dir) {
      sweep.travel += Math.abs(dx);
      return;
    }
    const now = performance.now();
    if (sweep.travel > 22) sweep.flips.push(now);
    sweep.dir = dir;
    sweep.travel = Math.abs(dx);
    while (sweep.flips.length && now - sweep.flips[0] > 1000) sweep.flips.shift();
    if (sweep.flips.length >= 4) {
      sweep.flips.length = 0;
      reveal(false);
    }
  }

  // The button's shake: a short, scripted rattle, then the reveal.
  function startScriptedShake(fromKeyboard) {
    if (busy) return;
    if (calm()) {
      energy = 1;
      reveal(fromKeyboard);
      return;
    }
    scriptedShake = { start: performance.now(), dur: 650, fromKeyboard };
  }

  function motionCapable() {
    return 'DeviceMotionEvent' in window && !finePointer;
  }

  // iOS asks for motion access only from a tap. script.js asks while
  // the bottle loads (window.__bottleMotion); if that didn't happen or
  // was refused, a button here offers it again.
  function setupMotion() {
    motionBtn.hidden = true;
    if (!motionCapable() || !motionWanted) {
      updateMotionButton();
      return;
    }
    const needsPermission = typeof DeviceMotionEvent.requestPermission === 'function';
    if (!needsPermission) {
      startMotion();
      return;
    }
    Promise.resolve(window.__bottleMotion).then(result => {
      if (result === 'granted') startMotion();
      else updateMotionButton();
    });
  }

  function onMotionButton() {
    if (motionOn) {
      // 2.5.4: shaking the phone can be switched off
      motionWanted = false;
      stopMotion();
      updateMotionButton();
      return;
    }
    motionWanted = true;
    if (typeof DeviceMotionEvent.requestPermission === 'function') {
      DeviceMotionEvent.requestPermission()
        .then(result => { if (result === 'granted') startMotion(); else updateMotionButton(); })
        .catch(updateMotionButton);
    } else {
      startMotion();
    }
  }

  function startMotion() {
    if (motionOn) return;
    window.addEventListener('devicemotion', onDeviceMotion);
    motionOn = true;
    updateMotionButton();
  }

  function stopMotion() {
    window.removeEventListener('devicemotion', onDeviceMotion);
    motionOn = false;
  }

  function updateMotionButton() {
    if (!motionCapable()) { motionBtn.hidden = true; return; }
    motionBtn.hidden = false;
    motionBtn.textContent = motionOn ? 'Turn off phone shaking' : 'Shake with your phone';
    motionBtn.setAttribute('aria-pressed', String(motionOn));
  }

  // Three sharp jolts within a second count as a shake.
  function onDeviceMotion(e) {
    const a = e.acceleration && e.acceleration.x !== null ? e.acceleration : null;
    if (!a) return;
    const mag = Math.hypot(a.x || 0, a.y || 0, a.z || 0);
    if (!calm()) {
      wobble.vel += (a.x || 0) * 0.012;
      wobble.vx += (a.x || 0) * 2;
    }
    energy = Math.min(1, energy + Math.max(0, mag - 3) * 0.008);
    const now = performance.now();
    if (mag > 13 && now - lastPeak > 140) {
      lastPeak = now;
      peaks.push(now);
      while (peaks.length && now - peaks[0] > 1000) peaks.shift();
      if (peaks.length >= 3) {
        peaks.length = 0;
        reveal(false);
      }
    }
  }


  /* ---------- The reveal ---------- */

  function reveal(fromKeyboard) {
    if (busy || !isOpen) return;
    busy = true;
    const item = nextItem();
    lastItem = item;
    energy = 1;

    const outgoing = !cardSlot.hidden ? dissolveCard() : Promise.resolve();
    outgoing.then(() => fillCard(item)).then(() => {
      if (!isOpen) return;
      const firstTime = cardSlot.hidden;
      cardSlot.hidden = false;
      stage.classList.add('has-card');
      shakeBtn.hidden = true;

      if (calm()) {
        card.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
        finish(item, fromKeyboard || firstTime);
        return;
      }

      popCork();
      const neck = neckOnScreen();
      const slot = card.getBoundingClientRect();
      const dx = neck.x - (slot.left + slot.width / 2);
      const dy = neck.y - (slot.top + slot.height / 2);
      burst(neck.x, neck.y);
      trailUntil = performance.now() + 1300;

      card.animate([
        { transform: `translate(${dx}px, ${dy}px) scale(0.05)`, opacity: 0, filter: 'blur(10px) brightness(2.2)' },
        { transform: `translate(${dx * 0.75}px, ${dy - 110}px) scale(0.24)`, opacity: 0.9, filter: 'blur(6px) brightness(1.8)', offset: 0.35 },
        { transform: `translate(${dx * 0.12}px, -12px) scale(0.94)`, opacity: 1, filter: 'blur(1px) brightness(1.15)', offset: 0.72 },
        { transform: 'none', opacity: 1, filter: 'none' },
      ], { duration: 1500, easing: 'cubic-bezier(0.22, 0.7, 0.2, 1)' });
      card.classList.remove('is-haloed');
      void card.offsetWidth;
      card.classList.add('is-haloed');

      setTimeout(() => finish(item, fromKeyboard || firstTime), 1300);
    });
  }

  function finish(item, moveFocus) {
    busy = false;
    live.textContent = `Out floats: ${item.title}. ${item.kicker}.`;
    // The Shake button hides once a card is out, so focus moves to the
    // card rather than getting lost.
    if (moveFocus || !root.contains(document.activeElement) || document.activeElement === shakeBtn) {
      card.focus({ preventScroll: true });
    }
  }

  function dissolveCard() {
    if (calm()) return Promise.resolve();
    const anim = card.animate([
      { opacity: 1, transform: 'none', filter: 'none' },
      { opacity: 0, transform: 'translateY(-24px) scale(0.96)', filter: 'blur(8px)' },
    ], { duration: 380, easing: 'ease-in', fill: 'forwards' });
    return anim.finished.catch(() => {}).then(() => anim.cancel());
  }

  function fillCard(item) {
    card.dataset.kind = item.kind;
    card.querySelector('.bm-card-kicker').textContent = item.kicker;
    card.querySelector('.bm-card-title').textContent = item.title;
    const line = card.querySelector('.bm-card-line');
    line.textContent = item.line;
    line.hidden = !item.line;

    const slot = card.querySelector('.bm-open-slot');
    slot.innerHTML = '';
    let action;
    if (item.href || item.external) {
      action = el('a', { class: 'bm-btn bm-btn-primary bm-open', href: item.href || item.external });
      if (item.external) {
        action.target = '_blank';
        action.rel = 'noopener noreferrer';
        action.innerHTML = `<span>${item.actionLabel}</span><span class="bm-visually-hidden"> (opens in new tab)</span>`;
      } else {
        action.textContent = item.actionLabel;
      }
    } else {
      action = el('button', { type: 'button', class: 'bm-btn bm-btn-primary bm-open', text: item.actionLabel });
      action.addEventListener('click', () => {
        returnFocusTo = null;
        close();
        item.act && item.act();
      });
    }
    slot.appendChild(action);

    const media = card.querySelector('.bm-card-media');
    const img = media.querySelector('img');
    const backdrop = media.querySelector('.bm-card-backdrop');
    media.classList.toggle('is-text', !item.image);
    if (!item.image) {
      img.removeAttribute('src');
      backdrop.style.backgroundImage = '';
      return Promise.resolve();
    }
    img.src = item.image;
    backdrop.style.backgroundImage = `url("${item.image}")`;
    // Wait (briefly) for the picture, so the card doesn't arrive empty.
    const ready = img.decode ? img.decode() : Promise.resolve();
    const timeout = new Promise(res => setTimeout(res, 1200));
    return Promise.race([ready, timeout]).catch(() => media.classList.add('is-text'));
  }

  function popCork() {
    cork.classList.remove('is-popped');
    void cork.getBoundingClientRect();
    cork.classList.add('is-popped');
  }


  /* ---------- Drawing ---------- */

  function sizeCanvas() {
    if (!canvas) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
    if (isOpen && paused) draw(performance.now());
  }

  // Where the bottle is on screen this frame: its box, scale, and the
  // same rock-and-sway the CSS applies to the glass.
  function bottleFrame() {
    const box = vessel.getBoundingClientRect();
    const scale = box.width / VB_W;
    return { left: box.left, top: box.top, scale };
  }

  function applyBottleTransform(f) {
    const px = PIVOT.x * f.scale;
    const py = PIVOT.y * f.scale;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.translate(f.left + px + wobble.x, f.top + py);
    ctx.rotate(wobble.angle);
    ctx.translate(-px, -py);
    ctx.scale(f.scale, f.scale);
  }

  function neckOnScreen() {
    const f = bottleFrame();
    const px = PIVOT.x, py = PIVOT.y;
    const cos = Math.cos(wobble.angle), sin = Math.sin(wobble.angle);
    const lx = NECK_TOP.x - px, ly = NECK_TOP.y - py;
    return {
      x: f.left + wobble.x + (px + lx * cos - ly * sin) * f.scale,
      y: f.top + (py + lx * sin + ly * cos) * f.scale,
    };
  }

  function frame(now) {
    if (!isOpen) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - lastFrame) / 1000);
    lastFrame = now;
    if (document.hidden) return;
    if (!paused || scriptedShake || outside.length) step(dt, now);
    // Drawn every frame even when paused (still, then), so the light
    // stays inside the glass while the bottle moves aside for a card.
    draw(now);
  }

  function step(dt, now) {
    const t = now / 1000;
    const still = paused;

    // Scripted rattle from the Shake button
    if (scriptedShake) {
      const k = (now - scriptedShake.start) / scriptedShake.dur;
      if (k >= 1) {
        const kb = scriptedShake.fromKeyboard;
        scriptedShake = null;
        reveal(kb);
      } else {
        const env = Math.sin(Math.PI * k);
        wobble.angle = 0.26 * env * Math.sin(k * Math.PI * 2 * 4);
        wobble.x = 14 * env * Math.sin(k * Math.PI * 2 * 4 + 0.6);
        wobble.vel = 0;
        wobble.vx = 0;
        energy = Math.max(energy, 0.4 + 0.6 * env);
      }
    }

    // Springs pull the bottle back upright
    if (!scriptedShake) {
      const prevVel = wobble.vel;
      wobble.vel += (-55 * wobble.angle - 4.5 * wobble.vel) * dt;
      wobble.angle = Math.max(-0.38, Math.min(0.38, wobble.angle + wobble.vel * dt));
      wobble.vx += (-60 * wobble.x - 7 * wobble.vx) * dt;
      wobble.x = Math.max(-30, Math.min(30, wobble.x + wobble.vx * dt));
      wobble.slosh = (wobble.vel - prevVel) / Math.max(dt, 0.001);
    }
    glass.style.transform = `translateX(${wobble.x.toFixed(2)}px) rotate(${wobble.angle.toFixed(4)}rad)`;

    energy *= Math.exp(-dt * 1.1);
    const stir = still ? 0 : 1;
    const speed = 1 + energy * 4;

    motes.forEach(m => {
      const fx = (Math.sin(m.y * 0.045 + t * 0.35 + m.ph) * 6 + Math.cos(t * 0.21 + m.x * 0.03) * 3) * speed;
      const fy = Math.cos(m.x * 0.05 - t * 0.3 + m.ph) * 5 * speed + (262 - m.y) * 0.05;
      m.vx += ((fx - m.vx) * 0.9 + (Math.random() - 0.5) * energy * 420) * dt * stir;
      m.vy += ((fy - m.vy) * 0.9 + (Math.random() - 0.5) * energy * 420) * dt * stir;
      m.vx -= wobble.vel * 6 * dt;
      m.x += m.vx * dt;
      m.y += m.vy * dt;
      contain(m, m.r);
    });

    tokens.forEach(k => {
      k.vx += ((Math.sin(t * 0.2 + k.ph) * 4 - k.vx) * 0.5 + (Math.random() - 0.5) * energy * 200) * dt;
      k.vy += ((Math.cos(t * 0.17 + k.ph) * 3 + (275 - k.y) * 0.04 - k.vy) * 0.5 + (Math.random() - 0.5) * energy * 200) * dt;
      k.vx -= wobble.vel * 4 * dt;
      k.x += k.vx * dt;
      k.y += k.vy * dt;
      k.rot += (k.vr + energy * (Math.random() - 0.5) * 6) * dt;
      contain(k, k.w * 0.4);
    });

    wisps.forEach(w => { w.a += w.sp * speed * dt; });

    // New sparkles: a few at rest, a shower when shaken
    const rate = 1.4 + energy * 34;
    if (Math.random() < rate * dt) {
      const m = pick(motes);
      sparkles.push({ x: m.x, y: m.y, life: 0, dur: rand(0.6, 1.1), size: rand(3, 7), c: pick(LIGHTS) });
    }
    sparkles = sparkles.filter(s => (s.life += dt / s.dur) < 1);

    // Outside sparks: the burst, and a trail behind the rising card
    if (trailUntil > now && !cardSlot.hidden) {
      const r = card.getBoundingClientRect();
      for (let i = 0; i < 3; i++) {
        outside.push({
          x: r.left + r.width / 2 + rand(-r.width, r.width) * 0.3,
          y: r.top + r.height / 2 + rand(-r.height, r.height) * 0.3,
          vx: rand(-20, 20), vy: rand(-10, 30), life: 0, dur: rand(0.6, 1), size: rand(1.5, 3.5), c: pick(LIGHTS),
        });
      }
    }
    outside = outside.filter(p => {
      p.life += dt / p.dur;
      p.vy += 18 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.98;
      return p.life < 1;
    });
  }

  function contain(p, r) {
    const minY = 58 + r;
    const maxY = 336 - r;
    if (p.y < minY) { p.y = minY; p.vy = Math.abs(p.vy) * 0.5; }
    if (p.y > maxY) { p.y = maxY; p.vy = -Math.abs(p.vy) * 0.5; }
    const hw = Math.max(2, halfWidth(p.y) - r);
    if (p.x > 100 + hw) { p.x = 100 + hw; p.vx = -Math.abs(p.vx) * 0.6; }
    if (p.x < 100 - hw) { p.x = 100 - hw; p.vx = Math.abs(p.vx) * 0.6; }
  }

  function burst(x, y) {
    for (let i = 0; i < 46; i++) {
      const a = rand(-Math.PI * 0.95, -Math.PI * 0.05);
      const s = rand(60, 260);
      outside.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: 0, dur: rand(0.7, 1.4), size: rand(1.5, 4.5), c: pick(LIGHTS) });
    }
    // Light near the neck rushes up and out
    motes.forEach(m => { if (m.y < 200) m.vy -= rand(40, 120); });
  }

  function draw(now) {
    const t = now / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    const f = bottleFrame();

    // The glow the bottle throws around itself
    applyBottleTransform(f);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.16 + energy * 0.3;
    const halo = sprites[LIGHTS[2]];
    ctx.drawImage(halo, -60, 70, 320, 320);
    ctx.globalAlpha = 0.1 + energy * 0.2;
    ctx.drawImage(sprites[LIGHTS[0]], 10, 160, 180, 200);

    // Everything inside the glass
    ctx.save();
    if (innerPath) ctx.clip(innerPath);

    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.fillStyle = 'rgba(40, 70, 90, 0.18)';
    ctx.fillRect(0, 0, VB_W, VB_H);

    ctx.globalCompositeOperation = 'lighter';
    wisps.forEach(w => {
      const x = 100 + Math.cos(w.a) * w.rx;
      const y = w.cy + Math.sin(w.a * 1.3) * w.ry * 0.6;
      ctx.globalAlpha = w.al * (1 + energy);
      ctx.drawImage(sprites[w.c], x - w.r, y - w.r, w.r * 2, w.r * 2);
    });

    tokens.forEach(k => drawToken(k, t));

    ctx.globalCompositeOperation = 'lighter';
    motes.forEach(m => {
      const tw = paused ? 0.8 : 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * m.sp * 2.2 + m.ph));
      const s = m.r * 7 * (1 + energy * 0.5);
      ctx.globalAlpha = Math.min(1, tw * (0.7 + energy * 0.4));
      ctx.drawImage(sprites[m.c], m.x - s / 2, m.y - s / 2, s, s);
    });

    sparkles.forEach(s => drawStar(s.x, s.y, s.size * Math.sin(Math.PI * s.life), s.c, Math.sin(Math.PI * s.life)));
    ctx.restore();

    // Sparks outside the bottle, in screen space
    if (outside.length) {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.globalCompositeOperation = 'lighter';
      outside.forEach(p => {
        const a = 1 - p.life;
        const s = p.size * 6;
        ctx.globalAlpha = a;
        ctx.drawImage(sprites[p.c], p.x - s / 2, p.y - s / 2, s, s);
        if (p.size > 3) drawStar(p.x, p.y, p.size * 2.2 * a, p.c, a);
      });
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  function drawToken(k, t) {
    ctx.save();
    ctx.translate(k.x, k.y);
    ctx.rotate(k.rot);
    const pulse = 0.5 + 0.5 * Math.sin(t * 0.8 + k.ph);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.25 + pulse * 0.2 + energy * 0.2;
    ctx.drawImage(sprites[LIGHTS[0]], -k.w, -k.w, k.w * 2, k.w * 2);
    ctx.globalCompositeOperation = 'source-over';
    if (k.scroll) {
      const w = k.w * 0.8, h = 7;
      ctx.globalAlpha = 0.6;
      ctx.fillStyle = '#F4E6C8';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.beginPath();
      ctx.arc(-w / 2, 0, h / 2, 0, Math.PI * 2);
      ctx.arc(w / 2, 0, h / 2, 0, Math.PI * 2);
      ctx.fillStyle = '#E2CDA2';
      ctx.fill();
      ctx.fillStyle = '#B35A3A';
      ctx.fillRect(-1, -h / 2, 2, h);
    } else if (k.img && k.img.complete && k.img.naturalWidth) {
      const ratio = k.img.naturalHeight / k.img.naturalWidth;
      const w = k.w;
      const h = Math.min(w * 1.3, w * ratio);
      ctx.globalAlpha = 0.5 + pulse * 0.15;
      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.fillRect(-w / 2 - 1.2, -h / 2 - 1.2, w + 2.4, h + 2.4);
      ctx.drawImage(k.img, -w / 2, -h / 2, w, h);
    }
    ctx.restore();
  }

  function drawStar(x, y, size, c, alpha) {
    if (size <= 0.1) return;
    ctx.globalAlpha = Math.max(0, alpha);
    ctx.fillStyle = `rgba(${c},1)`;
    ctx.beginPath();
    ctx.moveTo(x, y - size);
    ctx.quadraticCurveTo(x, y, x + size * 0.28, y);
    ctx.quadraticCurveTo(x, y, x, y + size);
    ctx.quadraticCurveTo(x, y, x - size * 0.28, y);
    ctx.quadraticCurveTo(x, y, x, y - size);
    ctx.moveTo(x - size * 0.7, y);
    ctx.quadraticCurveTo(x, y, x, y - size * 0.2);
    ctx.quadraticCurveTo(x, y, x + size * 0.7, y);
    ctx.quadraticCurveTo(x, y, x, y + size * 0.2);
    ctx.quadraticCurveTo(x, y, x - size * 0.7, y);
    ctx.fill();
  }

  window.BottleMode = { open, close };
})();
