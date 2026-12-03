/* ============================================
   PORTFOLIO — script.js
   Uma Dhamija

   Modules:
   1.  State
   2.  DOM Cache
   3.  Background Loop (single RAF for all cursor effects)
   4.  Hero Visibility Observer
   5.  Navigation — Scroll State
   6.  Navigation — Mobile Toggle
   7.  Navigation — Active Link Tracking
   8.  Scroll Reveal (IntersectionObserver)
   9.  Accessibility Controls
   10. Button Glow Tracking
   11. Project Tilt
   12. Preferences (localStorage)
   13. Smooth Scroll
   14. Modals
   15. Exploration Image Modal
   16. Scroll-to-Top Button
   17. Init
   ============================================ */

'use strict';


/* ============================================
   1. STATE
   Single source of truth — no scattered globals.
   ============================================ */

const state = {
  mouse:    { x: window.innerWidth / 2,  y: window.innerHeight / 2 },
  reveal:   { x: window.innerWidth / 2,  y: window.innerHeight / 2 },
  target:   { x: window.innerWidth / 2,  y: window.innerHeight / 2 },
  isInHero: true,
  navOpen:  false,
  heroSettleInPlayed: false,
  // System preference — checked once at load
  reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  // User preferences (populated by loadPreferences())
  theme:     'light',
  themeExplicit: false,
  quietMode: false,
  largeText: false,
};


/* ============================================
   2. DOM CACHE
   Query once, store references.
   Null-checks happen at point of use.
   ============================================ */

const dom = {
  html:             document.documentElement,
  body:             document.body,
  nav:              document.querySelector('.site-nav'),
  navToggle:        document.querySelector('.nav-toggle'),
  navLinks:         document.querySelector('.nav-links'),
  navLinksAll:      [...document.querySelectorAll('.nav-links a')],
  hero:             document.getElementById('hero'),
  work:             document.getElementById('work'),
  splashCanvas:     document.getElementById('splash-canvas'),
  stormReveal:      document.querySelector('.storm-reveal'),
  magneticEls:      [...document.querySelectorAll('.btn, .social-link, .control-btn')],
  themeToggle:      document.getElementById('theme-toggle'),
  quietToggle:      document.getElementById('quiet-toggle'),
  textSizeToggle:   document.getElementById('text-size-toggle'),
  scrollTopBtn:     document.getElementById('scroll-top-btn'),
  revealEls:        [...document.querySelectorAll('[data-reveal]')],
  revealStaggerEls: [...document.querySelectorAll('[data-reveal-stagger]')],
  explorationTriggers: [...document.querySelectorAll('.exploration-trigger')],
  explorationModalImage: document.getElementById('exploration-modal-image'),
  explorationModalCaption: document.getElementById('exploration-modal-caption'),
  explorationModalWall: document.getElementById('exploration-modal-wall'),
  explorationModalNav: document.getElementById('exploration-modal-nav'),
  projectImages:    [...document.querySelectorAll('.project-page .case-img, .project-page .kindred-hero-banner img, .project-page .case-hero-banner img, .project-page .case-hero-banner--breakout img, .project-page .project-image, .project-page .process-grid img')],
  sections:         [...document.querySelectorAll('section[id]')],
};

// Tilt reset registry (used when quiet-mode toggles on)
const tiltResetters = new Set();

function registerTiltResetter(fn) {
  if (typeof fn === 'function') tiltResetters.add(fn);
}

function resetTiltCards() {
  tiltResetters.forEach((reset) => reset());
}

function debounce(fn, delay = 100) {
  let timeoutId = null;

  return (...args) => {
    window.clearTimeout(timeoutId);
    timeoutId = window.setTimeout(() => {
      fn(...args);
    }, delay);
  };
}

function applyTheme(theme) {
  const nextTheme = theme === 'dark' ? 'dark' : 'light';
  const isLight = nextTheme === 'light';

  state.theme = nextTheme;
  dom.html.setAttribute('data-theme', nextTheme);

  if (!dom.themeToggle) return;

  dom.themeToggle.classList.toggle('active', !isLight);

  const icon = dom.themeToggle.querySelector('i');
  if (icon) icon.className = isLight ? 'fas fa-moon' : 'fas fa-sun';

  const label = dom.themeToggle.querySelector('.control-label');
  if (label) label.textContent = isLight ? 'Dark' : 'Light';

  dom.themeToggle.setAttribute(
    'aria-label',
    isLight ? 'Switch to dark mode' : 'Switch to light mode'
  );
}


/* ============================================
   3. BACKGROUND LOOP
   
   Single requestAnimationFrame loop handles ALL
   mouse-tracking effects:
   - Storm reveal (dark mode): lerped mask-image spotlight
   - Cursor dot (dark mode): direct position
   - Aurora glow (light mode): lerped radial warmth
   
   Using lerp (linear interpolation) for smooth,
   eased movement — easing = 0.12 gives a natural
   "drag" quality without being too sluggish.

   Performance notes:
   - Only updates mask-image when in hero + dark mode
   - Uses will-change on relevant elements (CSS)
   - Single RAF vs multiple setIntervals
   ============================================ */

function setupMouseTracking() {
  document.addEventListener('mousemove', (e) => {
    state.target.x = e.clientX;
    state.target.y = e.clientY;
    state.lastPointer = performance.now();
    wakeBackgroundLoop();
  }, { passive: true });
}

// The loop only runs while something moves: the pointer moved within
// BG_IDLE_MS, a watercolour bloom is on screen, or the dark-mode
// spotlight is still easing toward the pointer. Otherwise it sleeps
// (no work, no battery) until the next move or click wakes it.
const BG_IDLE_MS = 1200;
let bgLoopAwake = false;

function wakeBackgroundLoop() {
  if (bgLoopAwake) return;
  bgLoopAwake = true;
  requestAnimationFrame(runBackgroundLoop);
}

function runBackgroundLoop(now) {
  // Skip rendering effects on mobile, quiet mode, or system reduced-motion,
  // and while a page transition is running (index.html sets the flag) so
  // the card-to-story morph gets the whole frame budget.
  if (!state.quietMode && !state.reducedMotion && window.innerWidth >= 768 && !window.__vtRunning && !window.__bottleOpen) {
    const easing = 0.12;
    state.reveal.x += (state.target.x - state.reveal.x) * easing;
    state.reveal.y += (state.target.y - state.reveal.y) * easing;

    const isDark = dom.html.getAttribute('data-theme') !== 'light';

    // --- Storm reveal (dark mode only, hero only) ---
    if (dom.stormReveal && isDark && state.isInHero) {
      const radius = 130;
      const mask = `radial-gradient(
        circle ${radius}px at ${state.reveal.x}px ${state.reveal.y}px,
        rgba(0,0,0,0.92) 0%,
        rgba(0,0,0,0.55) 40%,
        rgba(0,0,0,0) 100%
      )`;
      dom.stormReveal.style.maskImage = mask;
      dom.stormReveal.style.webkitMaskImage = mask;
    }

    // --- Magnetic elements — nearby buttons/social/control icons lean toward the cursor ---
    runMagneticButtons();

    // --- Living watercolor splash field ---
    drawSplashField(now);
  }

  const easing = Math.abs(state.target.x - state.reveal.x) + Math.abs(state.target.y - state.reveal.y) > 0.5;
  const busy = now - (state.lastPointer || 0) < BG_IDLE_MS || splashBlooms.length > 0 || easing;
  if (busy) requestAnimationFrame(runBackgroundLoop);
  else bgLoopAwake = false;
}

const MAGNET_RADIUS = 90; // px — how close the cursor needs to be to start pulling
const MAGNET_STRENGTH = 10; // px — max lean at dead-center, main CTA buttons
const MAGNET_STRENGTH_SUBTLE = 4; // px — social links + accessibility controls (60% less)

function runMagneticButtons() {
  if (!dom.magneticEls.length) return;

  // Read every position first, then write, so the browser works out the
  // layout once per frame instead of once per button.
  const rects = dom.magneticEls.map((el) => el.getBoundingClientRect());
  dom.magneticEls.forEach((el, i) => {
    const rect = rects[i];
    if (!rect.width || !rect.height) return; // hidden (e.g. inside a closed modal)

    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = state.target.x - cx;
    const dy = state.target.y - cy;
    const dist = Math.hypot(dx, dy);

    if (dist < MAGNET_RADIUS) {
      const strength = (el.classList.contains('social-link') || el.classList.contains('control-btn'))
        ? MAGNET_STRENGTH_SUBTLE
        : MAGNET_STRENGTH;
      const pull = (1 - dist / MAGNET_RADIUS) * strength;
      const angle = Math.atan2(dy, dx);
      el.style.setProperty('--magnet-x', `${(Math.cos(angle) * pull).toFixed(2)}px`);
      el.style.setProperty('--magnet-y', `${(Math.sin(angle) * pull).toFixed(2)}px`);
    } else if (el.style.getPropertyValue('--magnet-x')) {
      el.style.removeProperty('--magnet-x');
      el.style.removeProperty('--magnet-y');
    }
  });
}


/* ============================================
   3b. LIVING WATERCOLOR SPLASH FIELD
   One fixed, full-viewport canvas — same architecture as .bg-layer —
   so there is no per-section boundary to clip against. Blooms live
   in document coordinates and are drawn at (worldY - scrollY) each
   frame, so they scroll naturally with the page while the canvas
   itself never resizes or gets cut at a section edge. That's what
   makes Hero → Work feel continuous rather than fragmented.

   All the expensive work — SVG feTurbulence/feDisplacementMap for the
   wet, deckled bleeding edge; layered multi-tone radial pigments; a
   desaturated turbulence pass for paper grain; salt speckles;
   satellite splatter droplets — happens ONCE per design, and once per
   colourway (honey → apricot → clay, read from the --splash-* tokens
   in styles.css), building an
   SVG string and rasterizing it into an Image. That build is sliced
   across requestIdleCallback (buildSplashLibrary()) so it never blocks
   load or first interaction. The per-frame draw never touches
   turbulence or gradients again: a bloom is two drawImage() calls —
   the two bracketing colourways, cross-fading as it expands so the
   pigment appears to shift hue. Drawn from inside
   runBackgroundLoop(), so it inherits the same quiet-mode /
   reduced-motion / mobile guards as everything else there.
   ============================================ */

// Colours live in styles.css (the --splash-* tokens are comma-separated
// lists), so the palette is defined once. The script is deferred, so the
// stylesheet has already loaded by the time this runs.
function readCssColorList(name) {
  return getComputedStyle(document.documentElement)
    .getPropertyValue(name).split(',').map((c) => c.trim()).filter(Boolean);
}

// Each geometry is rasterized once per colourway; a bloom cross-fades
// along this list as it expands, so the pigment appears to shift hue
// (honey → apricot → clay) while it spreads. All three share
// turbulence geometry, so the cross-fade is pixel-aligned — a
// colour morph, not a visible double image.
const readSplashColorways = () => ['--splash-1', '--splash-2', '--splash-3'].map(readCssColorList);
let SPLASH_COLORWAYS = readSplashColorways();
const SPLASH_SPECKLE = readCssColorList('--white')[0] || 'white';
const SPLASH_ART_SIZE = 460;  // viewBox units — see renderSplashSVG()
const SPLASH_RASTER   = 540;  // px the SVG is rasterized at (kept modest — blooms
                              // are heavily blurred, so upscaling is invisible and
                              // smaller sprites keep the per-frame draw cheap)
const SPLASH_DESIGN_COUNT = 4;

// Final on-screen ink strength. Deliberately low — the field is a tonal
// haze, not paint. Bump these two if it reads too faint.
const SPLASH_PEAK_DARK  = 0.30;
const SPLASH_PEAK_LIGHT = 0.36;
const SPLASH_START_SCALE = 0.34; // ambient blooms open from here, never a hard dot
const SPLASH_CREEP_CAP   = 1.7;  // how far past full size a bloom keeps wicking

// A click lands a small, saturated drop that sits for a beat, then
// releases outward and dilutes into the ambient field.
const SPLASH_CLICK_START_SCALE = 0.10;
const SPLASH_CLICK_PUNCH_MS    = 620;  // how long the concentrated drop lasts
const SPLASH_CLICK_PUNCH_AMP   = 2.6;  // peak alpha multiplier at the moment of impact

// No ambient blooms: the page stays clean until the reader presses on
// the background, and each press adds one (up to SPLASH_MAX_BLOOMS),
// which fades out on its own. Raise SPLASH_AMBIENT_MAX to have the
// page seed and top up a few blooms by itself again.
const SPLASH_AMBIENT_MAX = 0;
const SPLASH_MAX_BLOOMS = 5;
const SPLASH_SPAWN_MIN = 4500, SPLASH_SPAWN_MAX = 9000;

let splashCtx = null;
let splashW = 0, splashH = 0, splashDPR = 1;
let splashDocHeight = 0;
let splashHeroWorkBottom = 0; // px from document top to bottom of #work — the "landing" zone
let splashImages = []; // { imgs: [colorway Image, ...], ready }
let splashBlooms = [];
let splashLastSpawn = 0;
let splashNextSpawnDelay = 0;

function splashRnd(min, max) { return min + Math.random() * (max - min); }

function sizeSplashCanvas() {
  if (!dom.splashCanvas) return;
  if (!splashCtx) splashCtx = dom.splashCanvas.getContext('2d');
  // Cap at 1.5 — the field is soft/blurred, so full retina backing store
  // buys nothing visible and just makes every drawImage fill more pixels.
  splashDPR = Math.min(window.devicePixelRatio || 1, 1.5);
  splashW = window.innerWidth;
  splashH = window.innerHeight;
  dom.splashCanvas.width = splashW * splashDPR;
  dom.splashCanvas.height = splashH * splashDPR;
  dom.splashCanvas.style.width = splashW + 'px';
  dom.splashCanvas.style.height = splashH + 'px';
  splashCtx.setTransform(splashDPR, 0, 0, splashDPR, 0, 0);
}

function computeSplashDocMetrics() {
  splashDocHeight = document.body.scrollHeight;
  splashHeroWorkBottom = dom.work ? (dom.work.offsetTop + dom.work.offsetHeight) : splashDocHeight * 0.4;
}

// One design = a fixed set of overlapping ellipses + a fixed turbulence
// seed. renderSplashSVG() paints that same geometry in a given colourway;
// building all colourways off ONE geometry is what lets the runtime
// cross-fade between them without ghosting.
function buildSplashGeometry(seed) {
  const size = SPLASH_ART_SIZE;
  const cx = size * splashRnd(0.44, 0.5), cy = size * splashRnd(0.44, 0.5);
  const maxR = size * splashRnd(0.30, 0.36);

  // Salt speckles — crisp white flecks scattered across the wash, NOT
  // run through the turbulence filter. Fixed here so all three
  // colourways of this design carry the exact same texture.
  const speckles = [];
  const speckleCount = 22 + Math.floor(Math.random() * 14);
  for (let i = 0; i < speckleCount; i++) {
    const a = Math.random() * Math.PI * 2, d = Math.random() * maxR * 0.78;
    speckles.push({
      x: cx + Math.cos(a) * d,
      y: cy + Math.sin(a) * d * 0.85,
      r: splashRnd(0.6, 2.2),
      o: splashRnd(0.2, 0.55),
    });
  }

  // Satellite splatter droplets around the perimeter — same turbulence
  // filter as the main body so their edges match. colourIdx picks which
  // colourway slot they take, so they shift hue with the wash.
  const satellites = [];
  const satCount = 9 + Math.floor(Math.random() * 6);
  for (let i = 0; i < satCount; i++) {
    const a = Math.random() * Math.PI * 2, d = maxR * splashRnd(0.95, 1.6);
    const r = Math.random() < 0.78 ? splashRnd(2, 6) : splashRnd(7, 12);
    satellites.push({
      x: cx + Math.cos(a) * d,
      y: cy + Math.sin(a) * d * 0.9,
      rx: r,
      ry: r * splashRnd(0.7, 1),
      ci: Math.floor(Math.random() * 4),
      o: splashRnd(0.22, 0.46),
    });
  }

  return {
    seed,
    e1: { cx: cx - maxR * 0.10, cy: cy - maxR * 0.06, rx: maxR * 1.00, ry: maxR * 0.88 },
    e2: { cx: cx + maxR * 0.20, cy: cy + maxR * 0.16, rx: maxR * 0.84, ry: maxR * 0.72 },
    e3: { cx: cx + maxR * 0.14, cy: cy - maxR * 0.22, rx: maxR * 0.74, ry: maxR * 0.70 },
    e4: { cx: cx - maxR * 0.24, cy: cy + maxR * 0.12, rx: maxR * 0.66, ry: maxR * 0.62 },
    freqX: splashRnd(0.009, 0.014),
    freqY: splashRnd(0.013, 0.019),
    dispScale: splashRnd(34, 46),
    speckles,
    satellites,
  };
}

// A single soft wash — layered radial pigments, one wet deckled edge
// (feTurbulence + feDisplacementMap), satellite splatter droplets, salt
// speckles, and a whisper of paper grain.
function renderSplashSVG(g, colors) {
  const size = SPLASH_ART_SIZE;
  const s = g.seed;
  const grad = (id, c, cxp, cyp, r, o0) => `
      <radialGradient id="${id}" cx="${cxp}%" cy="${cyp}%" r="${r}%">
        <stop offset="0%" stop-color="${c}" stop-opacity="${o0}"/>
        <stop offset="52%" stop-color="${c}" stop-opacity="${(o0 * 0.42).toFixed(3)}"/>
        <stop offset="100%" stop-color="${c}" stop-opacity="0"/>
      </radialGradient>`;
  const ell = (e, id) => `<ellipse cx="${e.cx.toFixed(1)}" cy="${e.cy.toFixed(1)}" rx="${e.rx.toFixed(1)}" ry="${e.ry.toFixed(1)}" fill="url(#${id})"/>`;

  const satelliteEls = g.satellites.map((sp) =>
    `<ellipse cx="${sp.x.toFixed(1)}" cy="${sp.y.toFixed(1)}" rx="${sp.rx.toFixed(1)}" ry="${sp.ry.toFixed(1)}" fill="${colors[sp.ci]}" fill-opacity="${sp.o.toFixed(2)}" filter="url(#f${s})"/>`
  ).join('');
  const speckleEls = g.speckles.map((sp) =>
    `<circle cx="${sp.x.toFixed(1)}" cy="${sp.y.toFixed(1)}" r="${sp.r.toFixed(1)}" fill="${SPLASH_SPECKLE}" fill-opacity="${sp.o.toFixed(2)}"/>`
  ).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${SPLASH_RASTER}" height="${SPLASH_RASTER}" viewBox="0 0 ${size} ${size}">
    <defs>
      <filter id="f${s}" x="-80%" y="-80%" width="260%" height="260%">
        <feTurbulence type="fractalNoise" baseFrequency="${g.freqX.toFixed(4)} ${g.freqY.toFixed(4)}" numOctaves="4" seed="${s}" result="n"/>
        <feDisplacementMap in="SourceGraphic" in2="n" scale="${g.dispScale.toFixed(0)}" xChannelSelector="R" yChannelSelector="G"/>
        <feGaussianBlur stdDeviation="2.6"/>
      </filter>
      <filter id="grain${s}" x="-10%" y="-10%" width="120%" height="120%">
        <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${s + 40}" result="grain"/>
        <feColorMatrix in="grain" type="saturate" values="0"/>
      </filter>
      ${grad(`g${s}a`, colors[0], 36, 34, 78, 0.80)}
      ${grad(`g${s}b`, colors[1], 64, 40, 70, 0.60)}
      ${grad(`g${s}c`, colors[2], 52, 66, 70, 0.58)}
      ${grad(`g${s}d`, colors[3], 34, 60, 64, 0.48)}
      <clipPath id="clip${s}">
        <ellipse cx="${g.e1.cx.toFixed(1)}" cy="${g.e1.cy.toFixed(1)}" rx="${(g.e1.rx * 1.1).toFixed(1)}" ry="${(g.e1.ry * 1.1).toFixed(1)}" filter="url(#f${s})"/>
      </clipPath>
    </defs>
    ${satelliteEls}
    <g filter="url(#f${s})">
      ${ell(g.e1, `g${s}a`)}
      ${ell(g.e2, `g${s}c`)}
      ${ell(g.e3, `g${s}b`)}
      ${ell(g.e4, `g${s}d`)}
    </g>
    <rect x="0" y="0" width="${size}" height="${size}" filter="url(#grain${s})" opacity="0.055" clip-path="url(#clip${s})"/>
    <g clip-path="url(#clip${s})">${speckleEls}</g>
  </svg>`;
}

function buildSplashDesign(i) {
  const g = buildSplashGeometry(11 + i * 17);
  const entry = { imgs: [], ready: false, _loaded: 0 };
  SPLASH_COLORWAYS.forEach((colors) => {
    const img = new Image();
    img.onload = () => {
      entry._loaded++;
      if (entry._loaded === SPLASH_COLORWAYS.length) entry.ready = true;
    };
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(renderSplashSVG(g, colors));
    entry.imgs.push(img);
  });
  splashImages.push(entry);
}

// Build the first design synchronously so there's always something to
// draw immediately, then rasterize the rest in one idle slice off the
// critical path. feTurbulence rasterization is the only expensive bit
// and it's decoded off-thread once the <img src> is set; blooms whose
// design isn't ready yet just wait a frame (drawSplashBloom guards).
function buildSplashLibrary() {
  buildSplashDesign(0);
  const rest = () => {
    for (let i = 1; i < SPLASH_DESIGN_COUNT; i++) buildSplashDesign(i);
  };
  if (window.requestIdleCallback) window.requestIdleCallback(rest, { timeout: 800 });
  else setTimeout(rest, 120);
}

// The pigments follow the season (styles.css SEASONS): re-read them and
// rebuild the library. Blooms already on screen keep their old paint.
function refreshSplashPigments() {
  if (!splashCtx) return;
  SPLASH_COLORWAYS = readSplashColorways();
  splashImages = [];
  buildSplashLibrary();
}

// pos: optional {x, y} in WORLD coordinates (document-relative — see
// spawnClickSplash()) for a click-triggered bloom at a specific spot.
// Omitted for the ambient system's own randomly-placed spawns.
function makeSplashBloom(now, ageOffsetMs, pos) {
  let worldX, worldY;
  if (pos) {
    worldX = pos.x;
    worldY = pos.y;
  } else {
    // ~45% land in the hero+work "landing" zone (seen first: the
    // page opens on the bio, with Work right below); the rest spread across every other
    // section so no part of the page feels empty.
    const inLanding = Math.random() < 0.45;
    worldY = inLanding
      ? Math.random() * splashHeroWorkBottom
      : splashHeroWorkBottom + Math.random() * Math.max(1, splashDocHeight - splashHeroWorkBottom);

    // Near full-width now — the ink is faint enough to sit under text —
    // with only a slight margin so blooms rarely clip hard at the edge.
    worldX = splashRnd(0.06, 0.94) * splashW;
  }

  const N = SPLASH_COLORWAYS.length;
  const isClick = !!pos;
  return {
    worldX, worldY,
    isClick,
    // gentle positional drift over the whole life (px), so the wash
    // feels like it's still settling into the paper, never static.
    // A click drifts less — it's anchored to where you pressed.
    driftX: splashRnd(-44, 44) * (isClick ? 0.4 : 1),
    driftY: splashRnd(-30, 30) * (isClick ? 0.4 : 1),
    // May be null if the library hasn't finished its idle build yet —
    // drawSplashBloom assigns one lazily once designs are available.
    design: splashImages.length
      ? splashImages[Math.floor(Math.random() * splashImages.length)]
      : null,
    rotation: splashRnd(0, Math.PI * 2),
    flipX: Math.random() < 0.5 ? -1 : 1,
    // final on-screen diameter, px — clicks resolve a touch smaller so
    // the initial drop reads as concentrated, not a wide splash.
    displaySize: isClick ? 460 + Math.random() * 260 : 540 + Math.random() * 420,
    startScale: isClick ? SPLASH_CLICK_START_SCALE : SPLASH_START_SCALE,
    born: now - ageOffsetMs,
    // Where along the colourway list the pigment starts, and how far it
    // drifts (signed) as it expands — this is the "colours mix" effect.
    // A click starts pinned to the most saturated colourway (0) and
    // always drifts toward the paler end as it spreads and dilutes.
    colorPhase: isClick ? 0 : Math.random() * (N - 1),
    colorDrift: isClick ? splashRnd(1.3, 1.9) : (Math.random() < 0.5 ? -1 : 1) * splashRnd(0.7, 1.5),
    // A click reacts faster than the slow ambient wind-up — feels like
    // a direct response to the press, not a coincidence.
    growMs: isClick ? 1850 + Math.random() * 850 : 5600 + Math.random() * 3000,
    holdMs: isClick ? 3200 + Math.random() * 2000 : 6000 + Math.random() * 4500,
    fadeMs: isClick ? 3000 + Math.random() * 1400 : 4200 + Math.random() * 1800,
  };
}

function seedInitialSplashBlooms(now) {
  computeSplashDocMetrics();
  splashBlooms = [];
  // Only the ambient ceiling's worth at load (none by default), staggered
  // slightly so at least one is visibly still growing rather than all
  // appearing pre-grown — anything more than that is left for the
  // user's own clicks to add, not the page itself.
  for (let i = 0; i < SPLASH_AMBIENT_MAX; i++) {
    const b = makeSplashBloom(now, 0);
    // Modest stagger — the field opens with one wash mid-spread and one
    // just starting, rather than all in unison. Kept small so a seeded
    // bloom never lands already deep in its fade if the library takes a
    // moment to decode.
    b.born = now - i * splashRnd(900, 2600);
    splashBlooms.push(b);
  }
  splashLastSpawn = now;
  splashNextSpawnDelay = SPLASH_SPAWN_MIN + Math.random() * (SPLASH_SPAWN_MAX - SPLASH_SPAWN_MIN);
}

// Returns false once the bloom's full lifecycle (grow+hold+fade) is
// over. The heavy lifting already happened in renderSplashSVG() — this
// is two drawImage() calls per bloom (cross-fading colourways), scaled
// and faded per its lifecycle.
function drawSplashBloom(b, now, scrollY, isLight) {
  const age = now - b.born;
  const total = b.growMs + b.holdMs + b.fadeMs;
  if (age > total) return false;
  if (!b.design) {
    if (!splashImages.length) return true; // idle build hasn't produced one yet
    b.design = splashImages[Math.floor(Math.random() * splashImages.length)];
  }
  if (!b.design.ready) return true; // colourways not all decoded yet

  // How far through the "settling" part of life (everything after the
  // initial spread) — drives the slow creep AND the colour drift.
  const settleT = age < b.growMs
    ? 0
    : Math.min(1, (age - b.growMs) / (b.holdMs + b.fadeMs));

  // Scale. A click first lands as a concentrated DROP: for the punch
  // window it barely swells (ease-in, building tension), then releases
  // and spreads to full size, then — like every bloom — keeps wicking
  // outward slowly for the rest of its life. Water never really stops
  // creeping into paper until the pigment itself is gone.
  const CLICK_DROP_SCALE = 0.20; // size the drop reaches before it releases
  let scale;
  if (b.isClick && age < SPLASH_CLICK_PUNCH_MS) {
    const t = age / SPLASH_CLICK_PUNCH_MS;
    scale = b.startScale + (CLICK_DROP_SCALE - b.startScale) * (t * t);
  } else if (age < b.growMs) {
    const base = b.isClick ? CLICK_DROP_SCALE : b.startScale;
    const t = b.isClick
      ? (age - SPLASH_CLICK_PUNCH_MS) / (b.growMs - SPLASH_CLICK_PUNCH_MS)
      : age / b.growMs;
    scale = base + (1 - base) * (1 - Math.pow(1 - t, 3));
  } else {
    const eased = 1 - Math.pow(1 - settleT, 2.8); // long, stretched ease-out
    scale = 1 + (SPLASH_CREEP_CAP - 1) * eased;
  }

  let alpha;
  if (b.isClick) {
    // Snaps in fast (it's a direct reaction to the press), holds, fades.
    const fadeStart = b.growMs + b.holdMs;
    if (age < 110) alpha = age / 110;
    else if (age < fadeStart) alpha = 1;
    else alpha = 1 - (age - fadeStart) / b.fadeMs;
  } else if (age < b.growMs) {
    alpha = age / b.growMs;
  } else if (age < b.growMs + b.holdMs) {
    alpha = 1;
  } else {
    alpha = 1 - (age - b.growMs - b.holdMs) / b.fadeMs;
  }
  alpha = Math.max(0, alpha);

  const lifeT = age / total;
  const dx = b.driftX * lifeT;
  const dy = b.driftY * lifeT;

  const halfDisplay = (b.displaySize * scale) / 2;
  const cy = b.worldY - scrollY + dy;
  if (cy + halfDisplay < -100 || cy - halfDisplay > splashH + 100) return true; // alive, off-screen

  // Colour mix: the phase walks along SPLASH_COLORWAYS as the bloom
  // opens and settles; the two bracketing colourways cross-fade, so the
  // pigment appears to shift hue while it spreads. Same geometry +
  // turbulence seed in every colourway → a true morph, no ghost edge.
  const N = b.design.imgs.length;
  const spreadT = age < b.growMs ? (age / b.growMs) * 0.4 : 0.4 + 0.6 * settleT;
  let phase = b.colorPhase + b.colorDrift * spreadT;
  phase = Math.max(0, Math.min(N - 1 - 1e-4, phase));
  const idx = Math.floor(phase);
  const frac = phase - idx;
  const imgA = b.design.imgs[idx];
  const imgB = b.design.imgs[Math.min(N - 1, idx + 1)];

  let peak = isLight ? SPLASH_PEAK_LIGHT : SPLASH_PEAK_DARK;
  if (b.isClick) {
    // Saturated at the moment of impact, decaying to the ambient level
    // as the drop releases and dilutes into the field.
    const pd = Math.max(0, 1 - age / SPLASH_CLICK_PUNCH_MS);
    peak *= 1 + SPLASH_CLICK_PUNCH_AMP * pd * pd;
  }
  const half = b.displaySize / 2;

  splashCtx.save();
  splashCtx.translate(b.worldX + dx, cy);
  splashCtx.rotate(b.rotation);
  splashCtx.scale(b.flipX * scale, scale);
  splashCtx.globalAlpha = Math.min(1, alpha * peak * (1 - frac));
  splashCtx.drawImage(imgA, -half, -half, b.displaySize, b.displaySize);
  if (frac > 0.001 && imgB !== imgA) {
    splashCtx.globalAlpha = Math.min(1, alpha * peak * frac);
    splashCtx.drawImage(imgB, -half, -half, b.displaySize, b.displaySize);
  }
  splashCtx.restore();

  return true;
}

function drawSplashField(now) {
  if (!dom.splashCanvas || !splashCtx || !splashBlooms) return;

  splashCtx.clearRect(0, 0, splashW, splashH);
  const scrollY = window.scrollY;
  const isLight = dom.html.getAttribute('data-theme') === 'light';

  // Ambient auto-spawn only tops back up to SPLASH_AMBIENT_MAX (the
  // idle baseline) — it will never grow the count past that on
  // its own. Clicking is the only thing that pushes past it (see
  // setupSplashClickSpawn(), which checks the higher SPLASH_MAX_BLOOMS
  // ceiling instead) — those extras just fade out normally afterward.
  if (now - splashLastSpawn > splashNextSpawnDelay && splashBlooms.length < SPLASH_AMBIENT_MAX) {
    splashBlooms.push(makeSplashBloom(now, 0));
    splashLastSpawn = now;
    splashNextSpawnDelay = SPLASH_SPAWN_MIN + Math.random() * (SPLASH_SPAWN_MAX - SPLASH_SPAWN_MIN);
  }

  // Click splashes are light mode only: switching to dark clears any
  // still on screen at once (setupSplashClickSpawn() starts no new ones).
  if (!isLight) splashBlooms = splashBlooms.filter((b) => !b.isClick);

  splashBlooms = splashBlooms.filter((b) => drawSplashBloom(b, now, scrollY, isLight));
}

function setupSplashField() {
  if (!dom.splashCanvas) return;
  // reducedMotion is a static OS-level setting (checked once, never
  // changes this session) — skip the one-time build cost entirely for
  // those users. quietMode is a live, user-toggleable setting instead
  // (CSS already hides the canvas instantly; runBackgroundLoop's own
  // gate skips drawing) — building anyway means toggling it back off
  // mid-session resumes normally rather than staying permanently blank.
  if (state.reducedMotion) return;
  sizeSplashCanvas();
  buildSplashLibrary();
  seedInitialSplashBlooms(performance.now());

  window.addEventListener('resize', debounce(() => {
    sizeSplashCanvas();
    computeSplashDocMetrics();
  }, 150));
  // Document height can change as images/fonts finish loading.
  window.addEventListener('load', computeSplashDocMetrics);

  setupSplashClickSpawn();
}

// A press on empty background — not on anything interactive — drops a
// new splash right where the cursor/finger landed, growing noticeably
// faster than the ambient ones since it's a direct reaction to the
// press. `click` (rather than pointerdown) is deliberate: the browser
// already suppresses it after a drag/text-selection gesture, so this
// naturally ignores those without any extra bookkeeping.
const SPLASH_CLICK_INTERACTIVE_SELECTOR =
  'a, button, input, textarea, select, [role="button"], [tabindex]:not([tabindex="-1"]), .modal';

function setupSplashClickSpawn() {
  document.addEventListener('click', (e) => {
    // No click splashes in dark mode.
    if (state.theme === 'dark') return;
    if (state.reducedMotion || state.quietMode || window.innerWidth < 768) return;
    if (e.target.closest(SPLASH_CLICK_INTERACTIVE_SELECTOR)) return;
    // The hero card, nav and footer have their own splash (setupPressSplash)
    if (e.target.closest(SPLASH_PRESS_AREAS)) return;

    const pos = { x: e.clientX, y: e.clientY + window.scrollY };
    const b = makeSplashBloom(performance.now(), 0, pos);
    if (splashBlooms.length >= SPLASH_MAX_BLOOMS) splashBlooms.shift();
    splashBlooms.push(b);
    wakeBackgroundLoop();
  });
}



/* ============================================
   3c. WATER WAKE
   The cursor drags through the page like a fingertip through still
   water. A small height field (one cell per WATER_CELL px) carries
   the waves outward and lets them settle; a WebGL canvas behind the
   content (.water-canvas in styles.css) shades their slopes as faint
   light and shadow, so the paper looks gently disturbed while the
   content above it stays put. Homepage only (case studies keep a
   still page), light mode only (dark mode has its own storm
   background), desktop pointers only, never with reduced motion or
   Motion paused, and the loop sleeps once the water is still.
   ============================================ */

const WATER_CELL    = 6;     // px per simulation cell
const WATER_DAMPING = 0.92;  // how fast waves settle (lower: sooner)
const WATER_PUSH    = 0.32;  // how hard a fast stroke presses the surface
const WATER_RADIUS  = 2;     // cells around the cursor that it presses
const WATER_SHADE   = { hi: [1.0, 1.0, 1.0], lo: [0.36, 0.27, 0.2], hiMax: 0.25, loMax: 0.022 }; // highlight + shadow colour and their ceilings

function setupWaterWake() {
  if (dom.body.dataset.project) return; // a case study page
  if (state.reducedMotion || window.innerWidth < 768) return;
  if (!window.matchMedia('(pointer: fine)').matches) return;

  const canvas = document.createElement('canvas');
  canvas.className = 'water-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const gl = canvas.getContext('webgl2', { alpha: true, premultipliedAlpha: true, antialias: false });
  if (!gl) return;
  document.body.prepend(canvas);

  const compile = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    return sh;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, compile(gl.VERTEX_SHADER, `#version 300 es
    in vec2 a_pos;
    out vec2 v_uv;
    void main() {
      v_uv = vec2(a_pos.x * 0.5 + 0.5, 0.5 - a_pos.y * 0.5);
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }`));
  // Light falls from the top left: slopes facing it brighten, slopes
  // facing away darken. Flat water draws nothing.
  gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, `#version 300 es
    precision mediump float;
    uniform sampler2D u_h;
    uniform vec2 u_texel;
    uniform vec3 u_hi;
    uniform vec3 u_lo;
    uniform vec2 u_max;
    in vec2 v_uv;
    out vec4 o;
    void main() {
      float l = texture(u_h, v_uv - vec2(u_texel.x, 0.0)).r;
      float r = texture(u_h, v_uv + vec2(u_texel.x, 0.0)).r;
      float t = texture(u_h, v_uv - vec2(0.0, u_texel.y)).r;
      float b = texture(u_h, v_uv + vec2(0.0, u_texel.y)).r;
      float shade = (r - l) * 0.7 + (b - t) * 0.7;
      float a = shade > 0.0 ? min(shade * 1.2, u_max.x) : min(-shade * 1.2, u_max.y);
      vec3 c = shade > 0.0 ? u_hi : u_lo;
      o = vec4(c * a, a);
    }`));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { canvas.remove(); return; }
  gl.useProgram(prog);

  const quad = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, quad);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(prog, 'a_pos');
  gl.enableVertexAttribArray(aPos);
  gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);

  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  const u = (n) => gl.getUniformLocation(prog, n);
  const uTexel = u('u_texel'), uHi = u('u_hi'), uLo = u('u_lo'), uMax = u('u_max');

  let cols = 0, rows = 0, cur, prev;
  function size() {
    cols = Math.ceil(window.innerWidth / WATER_CELL) + 2;
    rows = Math.ceil(window.innerHeight / WATER_CELL) + 2;
    cur = new Float32Array(cols * rows);
    prev = new Float32Array(cols * rows);
    // Twice the simulation's resolution is plenty: the waves are soft
    // and the browser smooths the stretch.
    canvas.width = cols * 2;
    canvas.height = rows * 2;
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.R16F, cols, rows, 0, gl.RED, gl.FLOAT, cur);
    gl.uniform2f(uTexel, 1 / cols, 1 / rows);
  }
  size();
  window.addEventListener('resize', debounce(size, 150));

  // Press the surface along the path since the last move, harder the
  // faster the stroke, so a slow drift barely stirs it.
  let last = null;
  function press(x, y, amount) {
    const cx = Math.round(x / WATER_CELL) + 1;
    const cy = Math.round(y / WATER_CELL) + 1;
    for (let j = -WATER_RADIUS; j <= WATER_RADIUS; j++) {
      for (let i = -WATER_RADIUS; i <= WATER_RADIUS; i++) {
        const gx = cx + i, gy = cy + j;
        if (gx < 1 || gy < 1 || gx >= cols - 1 || gy >= rows - 1) continue;
        const fall = 1 - Math.hypot(i, j) / (WATER_RADIUS + 1);
        if (fall > 0) cur[gy * cols + gx] -= amount * fall;
      }
    }
  }

  let running = false;
  let calmFrames = 0;
  const isDark = () => dom.html.getAttribute('data-theme') === 'dark';
  function frame() {
    if (state.quietMode || document.hidden || isDark() || window.__bottleOpen) {
      cur.fill(0); prev.fill(0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      running = false;
      return;
    }
    // One step of the wave equation: each cell moves toward the
    // average of its neighbours, minus where it was, then settles.
    let energy = 0;
    for (let y = 1; y < rows - 1; y++) {
      for (let x = 1; x < cols - 1; x++) {
        const i = y * cols + x;
        const v = ((cur[i - 1] + cur[i + 1] + cur[i - cols] + cur[i + cols]) * 0.5 - prev[i]) * WATER_DAMPING;
        prev[i] = v;
        if (v > energy) energy = v; else if (-v > energy) energy = -v;
      }
    }
    const tmp = cur; cur = prev; prev = tmp;

    gl.uniform3fv(uHi, WATER_SHADE.hi);
    gl.uniform3fv(uLo, WATER_SHADE.lo);
    gl.uniform2f(uMax, WATER_SHADE.hiMax, WATER_SHADE.loMax);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, cols, rows, gl.RED, gl.FLOAT, cur);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    calmFrames = energy < 0.004 ? calmFrames + 1 : 0;
    if (calmFrames > 30) {
      cur.fill(0); prev.fill(0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      running = false;
      return;
    }
    requestAnimationFrame(frame);
  }

  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || state.quietMode || isDark()) return;
    if (last) {
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      const dist = Math.hypot(dx, dy);
      const amount = Math.min(dist / 30, 1) * WATER_PUSH;
      const steps = Math.max(1, Math.ceil(dist / WATER_CELL));
      for (let k = 1; k <= steps; k++) press(last.x + (dx * k) / steps, last.y + (dy * k) / steps, amount / steps * 2);
    }
    last = { x: e.clientX, y: e.clientY };
    if (!running) { running = true; calmFrames = 0; requestAnimationFrame(frame); }
  }, { passive: true });
  document.documentElement.addEventListener('mouseleave', () => { last = null; });
}


// Runs fn once the intro screen is out of the way (right away if it
// never showed). The intro starts fading on .intro-fade.
function whenIntroGone(fn) {
  const intro = document.getElementById('intro-screen');
  const gone = () => !intro || getComputedStyle(intro).display === 'none'
    || intro.classList.contains('intro-fade') || intro.classList.contains('intro-hidden');
  if (gone()) { fn(); return; }
  const obs = new MutationObserver(() => {
    if (!gone()) return;
    obs.disconnect();
    fn();
  });
  obs.observe(intro, { attributes: true, attributeFilter: ['class'] });
}

// Track whether user is in the hero section.
// Storm reveal only applies to hero (visual clarity on other sections).
function setupHeroObserver() {
  if (!dom.hero) return;

  const obs = new IntersectionObserver(
    (entries) => entries.forEach(e => {
      state.isInHero = e.isIntersecting;

      // First time the hero is in view (on load, since the page opens on
      // the bio) play a one-time blur/scale settle-in on the glass card,
      // once the intro screen has faded so it isn't hidden behind it.
      if (e.isIntersecting && !state.heroSettleInPlayed && !state.reducedMotion && !state.quietMode) {
        state.heroSettleInPlayed = true;
        whenIntroGone(() => {
          dom.body.classList.add('intro-active');
          requestAnimationFrame(() => requestAnimationFrame(() => {
            dom.body.classList.remove('intro-active');
          }));
        });
      }
    }),
    { threshold: 0 }
  );

  obs.observe(dom.hero);
}


/* ============================================
   4. NAVIGATION — SCROLL STATE
   Adds .scrolled class for visual elevation.
   On mobile, hides accessibility controls to save space.
   ============================================ */

function setupNavScroll() {
  if (!dom.nav) return;

  const updateNavState = () => {
    dom.nav.classList.toggle('scrolled', window.scrollY > 16);
  };

  window.addEventListener('scroll', debounce(updateNavState, 100), { passive: true });
  updateNavState();
}


/* ============================================
   5. NAVIGATION — MOBILE TOGGLE
   Hamburger ↔ X animation.
   Closes on: link click, Escape key, outside tap.
   Returns focus to toggle on close (WCAG 2.2).
   ============================================ */

function setupMobileNav() {
  if (!dom.navToggle || !dom.navLinks) return;

  const openNav = () => {
    state.navOpen = true;
    dom.navToggle.setAttribute('aria-expanded', 'true');
    dom.navLinks.classList.add('open');
    dom.body.style.overflow = 'hidden'; // Prevent scroll behind nav
  };

  const closeNav = (returnFocus = true) => {
    state.navOpen = false;
    dom.navToggle.setAttribute('aria-expanded', 'false');
    dom.navLinks.classList.remove('open');
    dom.body.style.overflow = '';
    // Return focus to toggle for keyboard users
    if (returnFocus) dom.navToggle.focus();
  };

  dom.navToggle.addEventListener('click', () => {
    state.navOpen ? closeNav(false) : openNav();
  });

  // Close when any nav link (or the Resume button) is clicked
  dom.navLinks.querySelectorAll('a, button').forEach(link => {
    link.addEventListener('click', () => closeNav(false));
  });

  // Close on Escape key — WCAG 2.1 SC 1.4.13
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.navOpen) closeNav();
  });
}


/* ============================================
   6. NAVIGATION — ACTIVE LINK TRACKING
   Uses IntersectionObserver on sections.
   Updates aria-current="true" on matching nav links.
   ============================================ */

function setupActiveLinks() {
  if (!dom.sections.length) return;

  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;

        const id = entry.target.getAttribute('id');

        dom.navLinksAll.forEach(link => {
          const href = link.getAttribute('href') ?? '';
          // Match both #id and /path#id formats
          const active = href === `#${id}` || href.endsWith(`#${id}`);
          link.setAttribute('aria-current', active ? 'true' : 'false');
        });
      });
    },
    {
      threshold: 0.3,
      rootMargin: '-10% 0px -55% 0px',
    }
  );

  dom.sections.forEach(s => obs.observe(s));
}


/* ============================================
   7. SCROLL REVEAL
   Single-element and staggered grid variants.
   Unobserves after triggering — fire once only.
   Skipped entirely if reducedMotion = true.
   ============================================ */

function setupScrollReveal() {
  // CSS handles immediate visibility for reduced-motion users
  if (state.reducedMotion) return;

  // Single-element reveals: require 14% visible before firing
  const singleOpts = {
    threshold: 0.14,
    rootMargin: '0px 0px -50px 0px',
  };

  // Stagger grid reveals: fire as soon as 1px is visible so the first
  // row of cards (which peeks at the bottom of the viewport on load)
  // is never invisible on initial render
  const staggerOpts = {
    threshold: 0.01,
    rootMargin: '0px 0px 0px 0px',
  };

  if (dom.revealEls.length) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in-view');
        obs.unobserve(entry.target);
      });
    }, singleOpts);

    dom.revealEls.forEach(el => obs.observe(el));
  }

  if (dom.revealStaggerEls.length) {
    const obs = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        entry.target.classList.add('in-view');
        obs.unobserve(entry.target);
      });
    }, staggerOpts);

    dom.revealStaggerEls.forEach(el => obs.observe(el));
  }
}


/* ============================================
   8. ACCESSIBILITY CONTROLS
   ============================================ */

function setupAccessibilityControls() {

  // --- Theme Toggle ---
  if (dom.themeToggle) {
    dom.themeToggle.addEventListener('click', () => {
      const currentlyLight = dom.html.getAttribute('data-theme') === 'light';
      const newTheme = currentlyLight ? 'dark' : 'light';
      state.themeExplicit = true;
      applyTheme(newTheme);

      savePreferences();
    });
  }

  // --- Quiet Mode Toggle ---
  if (dom.quietToggle) {
    dom.quietToggle.addEventListener('click', () => {
      state.quietMode = !state.quietMode;
      dom.body.classList.toggle('quiet-mode', state.quietMode);
      dom.quietToggle.classList.toggle('active', state.quietMode);
      updateQuietIcon();
      resetTiltCards();
      savePreferences();
    });
  }

  // --- Text Size Toggle ---
  if (dom.textSizeToggle) {
    dom.textSizeToggle.addEventListener('click', () => {
      state.largeText = !state.largeText;
      dom.body.classList.toggle('large-text', state.largeText);
      dom.textSizeToggle.classList.toggle('active', state.largeText);
      dom.textSizeToggle.setAttribute(
        'aria-label',
        state.largeText ? 'Reduce text size' : 'Increase text size'
      );
      savePreferences();
    });
  }
}


/* ============================================
   10. BUTTON GLOW TRACKING
   
   Each control tracks mouse position within its
   own bounds, then sets --btn-mx / --btn-my as
   percentages. CSS ::before uses these to position
   a subtle radial highlight under the cursor.
   ============================================ */

function setupLiquidMetal() {
  const targets = document.querySelectorAll('.btn, .social-link, .control-btn');

  targets.forEach(el => {
    el.addEventListener('mousemove', (e) => {
      const rect = el.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width)  * 100;
      const y = ((e.clientY - rect.top)  / rect.height) * 100;
      el.style.setProperty('--btn-mx', `${x}%`);
      el.style.setProperty('--btn-my', `${y}%`);
    }, { passive: true });

    // Reset glow to center on mouse leave
    el.addEventListener('mouseleave', () => {
      el.style.setProperty('--btn-mx', '50%');
      el.style.setProperty('--btn-my', '50%');
    }, { passive: true });
  });
}


/* ============================================
   11. PROJECT TILT (Cards + Panels)
   Subtle parallax tilt + ambient gradient tracking.
   Skips if reducedMotion or quietMode enabled.
   ============================================ */

function setupTiltCards() {
  const cards = document.querySelectorAll('.tilt-card');
  if (!cards.length) return;

  if (!window.matchMedia || !window.matchMedia('(pointer: fine)').matches) {
    return;
  }

  const clamp = (value, min, max) => Math.min(Math.max(value, min), max);
  const lerp = (start, end, amt) => start + (end - start) * amt;

  const supportsPointer = 'PointerEvent' in window;
  const enterEvent = supportsPointer ? 'pointerenter' : 'mouseenter';
  const moveEvent = supportsPointer ? 'pointermove' : 'mousemove';
  const leaveEvent = supportsPointer ? 'pointerleave' : 'mouseleave';

  cards.forEach(card => {
    let rafId = null;
    let rect = null;
    let isActive = false;
    const parsedMax = Number(card.dataset.tiltMax);
    const maxTilt = Number.isFinite(parsedMax) ? parsedMax : 10;
    const ease = 0.18;

    let currentTiltX = 0;
    let currentTiltY = 0;
    let currentGlowX = 50;
    let currentGlowY = 50;

    let targetTiltX = 0;
    let targetTiltY = 0;
    let targetGlowX = 50;
    let targetGlowY = 50;

    const reset = () => {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      card.classList.remove('is-tilting');
      isActive = false;
      rect = null;
      currentTiltX = 0;
      currentTiltY = 0;
      currentGlowX = 50;
      currentGlowY = 50;
      targetTiltX = 0;
      targetTiltY = 0;
      targetGlowX = 50;
      targetGlowY = 50;
      card.style.setProperty('--tilt-x', '0deg');
      card.style.setProperty('--tilt-y', '0deg');
      card.style.setProperty('--glow-x', '50%');
      card.style.setProperty('--glow-y', '50%');
    };

    registerTiltResetter(reset);

    const updateTargetsFromEvent = (e) => {
      if (!rect) rect = card.getBoundingClientRect();
      if (!rect.width || !rect.height) return;

      const x = clamp(e.clientX - rect.left, 0, rect.width);
      const y = clamp(e.clientY - rect.top, 0, rect.height);
      const pctX = x / rect.width;
      const pctY = y / rect.height;

      targetTiltY = (pctX - 0.5) * 2 * maxTilt;
      targetTiltX = (0.5 - pctY) * 2 * maxTilt;
      targetGlowX = pctX * 100;
      targetGlowY = pctY * 100;
    };

    const tick = () => {
      if (state.reducedMotion || state.quietMode) {
        reset();
        return;
      }

      currentTiltX = lerp(currentTiltX, targetTiltX, ease);
      currentTiltY = lerp(currentTiltY, targetTiltY, ease);
      currentGlowX = lerp(currentGlowX, targetGlowX, ease);
      currentGlowY = lerp(currentGlowY, targetGlowY, ease);

      card.style.setProperty('--tilt-x', `${currentTiltX.toFixed(2)}deg`);
      card.style.setProperty('--tilt-y', `${currentTiltY.toFixed(2)}deg`);
      card.style.setProperty('--glow-x', `${currentGlowX.toFixed(1)}%`);
      card.style.setProperty('--glow-y', `${currentGlowY.toFixed(1)}%`);

      const tiltSettled = Math.abs(targetTiltX - currentTiltX) < 0.01
        && Math.abs(targetTiltY - currentTiltY) < 0.01;
      const glowSettled = Math.abs(targetGlowX - currentGlowX) < 0.1
        && Math.abs(targetGlowY - currentGlowY) < 0.1;

      if (!isActive && tiltSettled && glowSettled) {
        reset();
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    const start = () => {
      if (!rafId) rafId = requestAnimationFrame(tick);
    };

    const handleEnter = (e) => {
      if (state.reducedMotion || state.quietMode) {
        reset();
        return;
      }
      card.classList.add('is-tilting');
      rect = card.getBoundingClientRect();
      isActive = true;
      updateTargetsFromEvent(e);
      start();
    };

    const handleMove = (e) => {
      if (!isActive) return;
      updateTargetsFromEvent(e);
    };

    const handleLeave = () => {
      isActive = false;
      rect = null;
      targetTiltX = 0;
      targetTiltY = 0;
      targetGlowX = 50;
      targetGlowY = 50;
      start();
    };

    card.addEventListener(enterEvent, handleEnter, { passive: true });
    card.addEventListener(moveEvent, handleMove, { passive: true });
    card.addEventListener(leaveEvent, handleLeave, { passive: true });
    if (supportsPointer) {
      card.addEventListener('pointercancel', handleLeave, { passive: true });
    }
    card.addEventListener('focusout', handleLeave);
  });
}


/* ============================================
   12. PREFERENCES
   localStorage key namespaced to avoid collisions.
   Fails silently if storage is unavailable
   (private browsing, storage quota exceeded, etc.)
   ============================================ */

const PREF_KEY = 'uma-dhamija-prefs-v1';

function savePreferences() {
  try {
    const prefs = {
      quietMode: state.quietMode,
      largeText: state.largeText,
    };

    // Persist theme only after an explicit user choice.
    if (state.themeExplicit) {
      prefs.theme = state.theme;
      prefs.themeExplicit = true;
    }

    localStorage.setItem(PREF_KEY, JSON.stringify(prefs));
  } catch (_) { /* Fail silently */ }
}

function loadPreferences() {
  applyTheme('light');
  state.themeExplicit = false;

  const isMobile = window.innerWidth < 768;

  // Auto-enable quiet mode on mobile devices and reduced-motion systems.
  // Saved user preferences can override this below.
  if (state.reducedMotion || isMobile) {
    state.quietMode = true;
    dom.body.classList.add('quiet-mode');
    if (dom.quietToggle) {
      dom.quietToggle.classList.add('active');
      dom.quietToggle.setAttribute('aria-label', 'Resume animations');
    }
  }

  try {
    const raw = localStorage.getItem(PREF_KEY);
    if (!raw) return;

    const prefs = JSON.parse(raw);

    if (
      prefs.themeExplicit === true &&
      prefs.theme &&
      ['light', 'dark'].includes(prefs.theme)
    ) {
      state.themeExplicit = true;
      applyTheme(prefs.theme);
    }

    // Respect explicit user preference for quiet mode.
    // Never override system prefers-reduced-motion.
    if ('quietMode' in prefs && !state.reducedMotion) {
      state.quietMode = prefs.quietMode;
      dom.body.classList.toggle('quiet-mode', prefs.quietMode);
      if (dom.quietToggle) {
        dom.quietToggle.classList.toggle('active', prefs.quietMode);
        dom.quietToggle.setAttribute('aria-label',
          prefs.quietMode ? 'Resume animations' : 'Pause animations');
      }
    }

    if (prefs.largeText) {
      state.largeText = true;
      dom.body.classList.add('large-text');
      if (dom.textSizeToggle) {
        dom.textSizeToggle.classList.add('active');
        dom.textSizeToggle.setAttribute('aria-label', 'Reduce text size');
      }
    }
  } catch (_) { /* Corrupt storage — ignore and use defaults */ }
}


/* ============================================
   13. SMOOTH SCROLLING
   JS-controlled to respect reducedMotion state.
   Falls back to CSS scroll-behavior: smooth (set on html).
   ============================================ */

function setupSmoothScroll() {
  document.querySelectorAll('a[href^="#"]').forEach(anchor => {
    anchor.addEventListener('click', (e) => {
      const href = anchor.getAttribute('href');
      if (!href || href === '#') return;

      const target = document.querySelector(href);
      if (!target) return;

      e.preventDefault();

      target.scrollIntoView({
        behavior: state.reducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });

      // Update URL hash without triggering a jump
      history.pushState(null, '', href);
    });
  });
}

function setupContactSubmissionFlow() {
  const contactForm = document.querySelector('.contact-form');

  if (contactForm) {
    let nextInput = contactForm.querySelector('input[name="_next"]');
    if (!nextInput) {
      nextInput = document.createElement('input');
      nextInput.type = 'hidden';
      nextInput.name = '_next';
      contactForm.appendChild(nextInput);
    }

    const nextUrl = new URL(window.location.href);
    nextUrl.searchParams.set('contact', 'sent');
    nextUrl.hash = 'hero';
    nextInput.value = nextUrl.toString();
  }

  // "Back to home" closes the dialog too; its #hero anchor still scrolls.
  document.querySelector('.success-cta')?.addEventListener('click', (event) => {
    const modal = event.currentTarget.closest('.modal');
    if (modal) closeModal(modal);
  });

  const currentUrl = new URL(window.location.href);
  if (currentUrl.searchParams.get('contact') !== 'sent') return;

  // Clean URL first so refresh doesn't re-open the meme popup.
  currentUrl.searchParams.delete('contact');
  const cleanedUrl = `${currentUrl.pathname}${currentUrl.search}${currentUrl.hash}`;
  history.replaceState(null, '', cleanedUrl);

  openModal('contact-success-modal', null);
}


/* ============================================
   14. MODALS (Blog posts)
   
   Focus management:
   - On open: focus moves to close button
   - On close: focus returns to trigger element
   This satisfies WCAG 2.1 SC 2.4.3 (Focus Order)
   and 2.4.11 (Focus Appearance) via :focus-visible CSS.

   Note: For a production site, consider a
   full focus-trap implementation to prevent
   users from tabbing behind open modals.
   ============================================ */

function setupModals() {
  // Open via data-modal attribute
  document.querySelectorAll('[data-modal]').forEach(trigger => {
    trigger.addEventListener('click', () => {
      openModal(trigger.getAttribute('data-modal'), trigger);
    });

    // Support keyboard activation (enter/space on non-button elements)
    if (trigger.tagName !== 'BUTTON') {
      trigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          openModal(trigger.getAttribute('data-modal'), trigger);
        }
      });
    }
  });

  // Close via close button
  document.querySelectorAll('.modal-close').forEach(btn => {
    btn.addEventListener('click', () => {
      const modal = btn.closest('.modal');
      if (modal) closeModal(modal);
    });
  });

  // Close on backdrop click (click on modal overlay, not content)
  document.querySelectorAll('.modal').forEach(modal => {
    modal.addEventListener('click', (e) => {
      if (e.target === modal) closeModal(modal);
    });
  });

  // Close on Escape key and trap Tab focus inside active modal
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      document.querySelectorAll('.modal.active').forEach(closeModal);
      return;
    }

    if (e.key !== 'Tab' || !_activeModal) return;

    const focusable = getFocusableElements(_activeModal);
    if (!focusable.length) {
      e.preventDefault();
      return;
    }

    const first = focusable[0];
    const last = focusable[focusable.length - 1];

    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
      return;
    }

    if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  });
}

// Store the element that opened the modal to restore focus on close
let _modalTrigger = null;
let _activeModal = null;

function getFocusableElements(container) {
  const selector = [
    'a[href]',
    'button:not([disabled])',
    'input:not([type="hidden"]):not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
  ].join(', ');

  return [...container.querySelectorAll(selector)].filter((el) => {
    if (el.getAttribute('aria-hidden') === 'true') return false;
    return el.offsetParent !== null || el === document.activeElement;
  });
}

function openModal(id, triggerEl) {
  const modal = document.getElementById(id);
  if (!modal) return;

  _modalTrigger = triggerEl ?? null;

  modal.classList.add('active');
  
  // Add blog-modal class for writing/blog content modals on mobile
  const isBlogModal = id && (id.includes('blog') || id.includes('writing'));
  if (isBlogModal) {
    modal.classList.add('blog-modal');
  }
  
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('role', 'dialog');
  modal.removeAttribute('aria-hidden');
  dom.body.style.overflow = 'hidden';
  _activeModal = modal;

  // Move focus into modal after animation frame
  requestAnimationFrame(() => {
    const focusable = getFocusableElements(modal);
    if (focusable.length) focusable[0].focus();
  });
}

function closeModal(modal) {
  modal.classList.remove('active');
  modal.classList.remove('blog-modal');
  modal.setAttribute('aria-hidden', 'true');
  dom.body.style.overflow = '';

  if (modal.id === 'exploration-image-modal' && dom.explorationModalImage) {
    dom.explorationModalImage.removeAttribute('src');
    dom.explorationModalImage.alt = '';
    if (dom.explorationModalCaption) dom.explorationModalCaption.textContent = '';
    dom.explorationModalImage.hidden = false;
    if (dom.explorationModalWall) {
      dom.explorationModalWall.innerHTML = '';
      dom.explorationModalWall.hidden = true;
    }
    if (dom.explorationModalNav) dom.explorationModalNav.hidden = true;
  }

  if (modal.id === 'project-image-modal') {
    const modalImage = modal.querySelector('#project-modal-image');
    const modalCaption = modal.querySelector('#project-modal-caption');
    if (modalImage) {
      modalImage.removeAttribute('src');
      modalImage.alt = '';
    }
    if (modalCaption) modalCaption.textContent = '';
  }

  // Return focus to the element that triggered the modal
  if (_modalTrigger) {
    _modalTrigger.focus();
    _modalTrigger = null;
  }

  _activeModal = document.querySelector('.modal.active');
}

function setupCarousel(carouselElement, cardSelector, onCardClick) {
  const track = carouselElement?.querySelector('.carousel-track');
  const prevBtn = carouselElement?.querySelector('.prev-btn');
  const nextBtn = carouselElement?.querySelector('.next-btn');
  const dots = carouselElement?.querySelector('.carousel-dots');
  const count = carouselElement?.querySelector('.carousel-count');
  const cards = [...carouselElement.querySelectorAll(cardSelector)];

  if (!carouselElement || !track || !dots || !cards.length) return;

  let activeIndex = Math.max(cards.findIndex(card => card.classList.contains('active')), 0);
  let touchStartX = 0;
  let touchStartY = 0;

  const normalizedDistance = (index) => {
    let distance = index - activeIndex;
    const halfway = Math.floor(cards.length / 2);

    if (distance > halfway) distance -= cards.length;
    if (distance < -halfway) distance += cards.length;

    return distance;
  };

  const setActiveIndex = (index) => {
    activeIndex = (index + cards.length) % cards.length;

    cards.forEach((card, cardIndex) => {
      const distance = normalizedDistance(cardIndex);
      const isActive = distance === 0;

      card.classList.remove('active', 'prev', 'prev2', 'next', 'next2', 'hidden');

      if (distance === 0) {
        card.classList.add('active');
      } else if (distance === -1) {
        card.classList.add('prev');
      } else if (distance === -2) {
        card.classList.add('prev2');
      } else if (distance === 1) {
        card.classList.add('next');
      } else if (distance === 2) {
        card.classList.add('next2');
      } else {
        card.classList.add('hidden');
      }

      card.setAttribute('tabindex', isActive ? '0' : '-1');
      card.setAttribute('aria-hidden', Math.abs(distance) > 2 ? 'true' : 'false');
      card.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });

    [...dots.children].forEach((dot, dotIndex) => {
      const isActive = dotIndex === activeIndex;
      dot.classList.toggle('active', isActive);
      dot.setAttribute('aria-selected', isActive ? 'true' : 'false');
      dot.setAttribute('tabindex', isActive ? '0' : '-1');
    });

    // "2 / 5", shown on phones in place of the dots (as in Writings)
    if (count) count.textContent = `${activeIndex + 1} / ${cards.length}`;
  };

  dots.innerHTML = '';
  cards.forEach((card, index) => {
    const label = card.getAttribute('data-image-alt') ?? card.getAttribute('aria-label') ?? `Item ${index + 1}`;
    const dot = document.createElement('button');
    dot.type = 'button';
    dot.className = 'deck-dot';
    dot.setAttribute('role', 'tab');
    dot.setAttribute('aria-label', `Go to ${label}`);
    dot.addEventListener('click', () => setActiveIndex(index));
    dots.appendChild(dot);

    card.addEventListener('click', (event) => {
      if (index !== activeIndex) {
        event.preventDefault();
        setActiveIndex(index);
      }

      if (onCardClick) {
        onCardClick(card, event);
      }
    });

    card.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        setActiveIndex(activeIndex - 1);
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        setActiveIndex(activeIndex + 1);
        return;
      }

      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (index === activeIndex) {
          if (onCardClick) {
            onCardClick(card, event);
          }
        } else {
          setActiveIndex(index);
        }
      }
    });
  });

  prevBtn?.addEventListener('click', () => setActiveIndex(activeIndex - 1));
  nextBtn?.addEventListener('click', () => setActiveIndex(activeIndex + 1));

  track.addEventListener('touchstart', (event) => {
    const touch = event.changedTouches[0];
    if (!touch) return;
    touchStartX = touch.clientX;
    touchStartY = touch.clientY;
  }, { passive: true });

  track.addEventListener('touchend', (event) => {
    const touch = event.changedTouches[0];
    if (!touch) return;

    const deltaX = touch.clientX - touchStartX;
    const deltaY = touch.clientY - touchStartY;

    if (Math.abs(deltaX) < 40 || Math.abs(deltaX) < Math.abs(deltaY)) return;

    setActiveIndex(deltaX < 0 ? activeIndex + 1 : activeIndex - 1);
  }, { passive: true });

  setActiveIndex(activeIndex);
}

function setupExplorationGallery() {
  if (!dom.explorationTriggers.length || !dom.explorationModalImage) return;

  const carousel = document.querySelector('#explorations .carousel-3d');

  if (!carousel) {
    // Fallback for non-carousel layout
    dom.explorationTriggers.forEach(trigger => {
      trigger.addEventListener('click', () => {
        const imageSrc = trigger.getAttribute('data-image-src');
        const imageAlt = trigger.getAttribute('data-image-alt') ?? 'Exploration image';
        if (!imageSrc) return;

        dom.explorationModalImage.src = imageSrc;
        dom.explorationModalImage.alt = imageAlt;
        if (dom.explorationModalCaption) dom.explorationModalCaption.textContent = imageAlt;

        openModal('exploration-image-modal', trigger);
      });
    });

    return;
  }

  // A card with several images (Paintings, Photography) opens as a
  // gallery wall of all of them. Picking one shows it large, with
  // previous/next (buttons, arrow keys, swipe) and a way back.
  const wall = dom.explorationModalWall;
  const nav = dom.explorationModalNav;
  const image = dom.explorationModalImage;
  const modal = document.getElementById('exploration-image-modal');
  const navCount = nav?.querySelector('.deck-count');
  let set = [];      // the images of the card that is open
  let current = 0;   // the one last shown large

  const viewingOne = () => modal?.classList.contains('active') && nav && !nav.hidden;

  const showOne = (index) => {
    current = (index + set.length) % set.length;
    const photo = set[current];
    image.src = photo.dataset.full || photo.getAttribute('src');
    image.alt = photo.alt;
    if (dom.explorationModalCaption) dom.explorationModalCaption.textContent = photo.alt;
    if (navCount) navCount.textContent = `${current + 1} / ${set.length}`;
    wall.hidden = true;
    image.hidden = false;
    nav.hidden = false;
  };

  const showWall = () => {
    nav.hidden = true;
    image.hidden = true;
    image.removeAttribute('src');
    wall.hidden = false;
    wall.children[current]?.focus();
  };

  const openPhotoSet = (trigger, photos) => {
    set = photos;
    current = 0;
    wall.innerHTML = '';
    wall.classList.toggle('is-pair', photos.length < 3);
    photos.forEach((photo, index) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'exploration-wall-item';
      btn.setAttribute('aria-label', `View ${photo.alt.toLowerCase()}`);
      const img = document.createElement('img');
      // The wall uses the small card image, not the full-size file.
      img.src = photo.getAttribute('src');
      img.alt = '';
      img.width = photo.getAttribute('width');
      img.height = photo.getAttribute('height');
      btn.appendChild(img);
      btn.addEventListener('click', () => {
        showOne(index);
        nav.querySelector('[data-gallery="next"]')?.focus();
      });
      wall.appendChild(btn);
    });

    nav.hidden = true;
    image.hidden = true;
    wall.hidden = false;
    openModal('exploration-image-modal', trigger);
  };

  nav?.addEventListener('click', (event) => {
    const action = event.target.closest('[data-gallery]')?.dataset.gallery;
    if (action === 'prev') showOne(current - 1);
    if (action === 'next') showOne(current + 1);
    if (action === 'wall') showWall();
  });

  document.addEventListener('keydown', (event) => {
    if (!viewingOne()) return;
    if (event.key === 'ArrowLeft') { event.preventDefault(); showOne(current - 1); }
    if (event.key === 'ArrowRight') { event.preventDefault(); showOne(current + 1); }
  });

  let swipeX = 0;
  let swipeY = 0;
  image.addEventListener('touchstart', (event) => {
    swipeX = event.changedTouches[0].clientX;
    swipeY = event.changedTouches[0].clientY;
  }, { passive: true });
  image.addEventListener('touchend', (event) => {
    if (!viewingOne()) return;
    const dx = event.changedTouches[0].clientX - swipeX;
    const dy = event.changedTouches[0].clientY - swipeY;
    if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy)) return;
    showOne(dx < 0 ? current + 1 : current - 1);
  }, { passive: true });

  const openExplorationImage = (trigger, event) => {
    const photos = [...trigger.querySelectorAll('[data-photo]')];
    if (photos.length > 1 && wall && nav) {
      openPhotoSet(trigger, photos);
      return;
    }

    const imageSrc = trigger.getAttribute('data-image-src');
    const imageAlt = trigger.getAttribute('data-image-alt') ?? 'Exploration image';
    if (!imageSrc) return;

    dom.explorationModalImage.src = imageSrc;
    dom.explorationModalImage.alt = imageAlt;
    if (dom.explorationModalCaption) dom.explorationModalCaption.textContent = imageAlt;

    openModal('exploration-image-modal', trigger);
  };

  setupCarousel(carousel, '.exploration-trigger', openExplorationImage);
}

function setupWritingCarousel() {
  const carousel = document.querySelector('#writing .carousel-3d');

  if (!carousel) return;

  const onWritingCardClick = (card) => {
    // Check if it's an external link
    const externalUrl = card.getAttribute('data-external');
    if (externalUrl) {
      window.open(externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }

    // Otherwise trigger the modal (handled by setupModals via data-modal)
    const modalId = card.getAttribute('data-modal');
    if (modalId) {
      openModal(modalId, card);
    }
  };

  setupCarousel(carousel, '.writing-trigger', onWritingCardClick);
}

function setupProjectImageLightbox() {
  if (!dom.projectImages.length) return;

  let modal = document.getElementById('project-image-modal');

  if (!modal) {
    modal = document.createElement('div');
    modal.className = 'modal modal-image';
    modal.id = 'project-image-modal';
    modal.setAttribute('aria-labelledby', 'project-image-title');
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-hidden', 'true');
    modal.innerHTML = `
      <div class="modal-content exploration-modal-content" role="document">
        <button class="modal-close" aria-label="Close image">&times;</button>
        <h2 id="project-image-title">Project image</h2>
        <img id="project-modal-image" class="exploration-modal-image" src="" alt="" loading="lazy" decoding="async" width="1200" height="900">
        <p id="project-modal-caption" class="exploration-modal-caption"></p>
      </div>
    `;
    dom.body.appendChild(modal);
  }

  const modalImage = modal.querySelector('#project-modal-image');
  const modalCaption = modal.querySelector('#project-modal-caption');
  if (!modalImage) return;

  dom.projectImages.forEach((image, index) => {
    const label = image.alt?.trim() || `Project image ${index + 1}`;
    image.classList.add('expandable-media');
    image.setAttribute('role', 'button');
    image.setAttribute('tabindex', '0');
    image.setAttribute('aria-label', `Expand image: ${label}`);

    const openImageModal = () => {
      modalImage.src = image.currentSrc || image.src;
      modalImage.alt = label;
      if (modalCaption) modalCaption.textContent = label;
      openModal('project-image-modal', image);
    };

    image.addEventListener('click', openImageModal);
    image.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        openImageModal();
      }
    });
  });
}

function setupScrollTopButton() {
  if (!dom.scrollTopBtn) {
    const btn = document.createElement('button');
    btn.className = 'scroll-top-btn';
    btn.id = 'scroll-top-btn';
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Scroll to top');
    btn.setAttribute('title', 'Scroll to top');
    btn.innerHTML = '<i class="fas fa-arrow-up" aria-hidden="true"></i>';
    dom.body.appendChild(btn);
    dom.scrollTopBtn = btn;
  }

  if (!dom.scrollTopBtn) return;

  const updateVisibility = () => {
    dom.scrollTopBtn.classList.toggle('visible', window.scrollY > 420);
  };

  window.addEventListener('scroll', debounce(updateVisibility, 100), { passive: true });

  updateVisibility();

  // On phones the button would sit on top of the contact form's fields;
  // CSS hides it (below 768px) while the form is on screen.
  const contactForm = document.querySelector('.contact-form');
  if (contactForm && 'IntersectionObserver' in window) {
    new IntersectionObserver(([entry]) => {
      dom.scrollTopBtn.classList.toggle('is-suppressed', entry.isIntersecting);
    }).observe(contactForm);
  }

  dom.scrollTopBtn.addEventListener('click', () => {
    window.scrollTo({
      top: 0,
      behavior: state.reducedMotion ? 'auto' : 'smooth',
    });
  });
}

function setupViewportMaintenance() {
  window.addEventListener('resize', debounce(() => {
    resetTiltCards();
  }, 100));
}


/* ============================================
   11b. IMPACT LINES (swipe, tap, hover)
   Each featured card holds a few highlights in one spot. They only
   change when the visitor asks (no auto-advance):
   - phones: swipe the highlight sideways, tap the next one peeking
     in from the right, or tap a dot
   - desktop: click or hover a dot
   - keyboard: Left/Right arrows while the card is focused
   The card is a link, so taps on a dot and swipes are caught at the
   window in the capture phase, before index.html's card-click
   handler starts the page transition. Screen readers get every line
   (the dots are aria-hidden).
   ============================================ */

const SWIPE_MIN = 40; // px of sideways travel that counts as a swipe

function setupImpactRotation() {
  const groups = [...document.querySelectorAll('.card-impact[data-rotate]')]
    .map((el) => ({ el, card: el.closest('.project-card'), lines: [...el.querySelectorAll('li')], at: 0 }))
    .filter((g) => g.card && g.lines.length > 1);
  if (!groups.length) return;

  function show(g, i) {
    const n = g.lines.length;
    i = ((i % n) + n) % n;
    if (i === g.at) return;
    g.lines[g.at].classList.remove('is-active');
    g.dots[g.at].classList.remove('is-active');
    g.at = i;
    g.lines[i].classList.add('is-active');
    g.dots[i].classList.add('is-active');
    g.list.style.setProperty('--at', String(i));
  }

  groups.forEach((g) => {
    g.lines.forEach((li, i) => li.classList.toggle('is-active', i === 0));
    const row = document.createElement('div');
    row.className = 'card-impact-dots';
    row.setAttribute('aria-hidden', 'true');
    g.dots = g.lines.map((_, i) => {
      const dot = document.createElement('span');
      dot.className = `card-impact-dot${i === 0 ? ' is-active' : ''}`;
      dot.dataset.index = String(i);
      dot.addEventListener('mouseenter', () => show(g, i));
      row.appendChild(dot);
      return dot;
    });
    g.el.after(row);
    g.row = row;
    g.card.__impact = g;

    // Lay the highlights out in a sideways track, so the next one peeks
    // in from the right edge: a cue that there is more to swipe to.
    const list = g.el.querySelector('.card-impact-lines');
    const viewport = document.createElement('div');
    viewport.className = 'card-impact-viewport';
    list.before(viewport);
    viewport.appendChild(list);
    g.list = list;
    g.lines.forEach((li, i) => { li.dataset.index = String(i); });

    // Swipe: the highlight and its dots are the swipe zone. touch-action
    // (styles.css) leaves vertical scrolling to the browser.
    let x0 = null, y0 = 0;
    [g.el, row].forEach((zone) => {
      zone.addEventListener('pointerdown', (e) => {
        if (e.pointerType === 'mouse') return;
        x0 = e.clientX; y0 = e.clientY;
      });
      zone.addEventListener('pointerup', (e) => {
        if (x0 === null) return;
        const dx = e.clientX - x0, dy = e.clientY - y0;
        x0 = null;
        if (Math.abs(dx) < SWIPE_MIN || Math.abs(dx) < Math.abs(dy) * 1.2) return;
        show(g, g.at + (dx < 0 ? 1 : -1));
        g.swiped = performance.now();
      });
      zone.addEventListener('pointercancel', () => { x0 = null; });
    });

    g.card.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowRight') { e.preventDefault(); show(g, g.at + 1); }
      if (e.key === 'ArrowLeft')  { e.preventDefault(); show(g, g.at - 1); }
    });
  });

  // Runs before any card-click handler: a dot tap switches the line,
  // and the click that can follow a swipe never opens the case study.
  window.addEventListener('click', (e) => {
    const card = e.target.closest && e.target.closest('.project-card');
    const g = card && card.__impact;
    if (!g) return;
    const dot = e.target.closest('.card-impact-dot');
    // The peeking (inactive) highlight is a tap target too.
    const peek = e.target.closest('.card-impact-lines li:not(.is-active)');
    const justSwiped = g.swiped && performance.now() - g.swiped < 600;
    if (!dot && !peek && !justSwiped) return;
    e.preventDefault();
    e.stopPropagation();
    g.swiped = 0;
    const target = dot || peek;
    if (target) show(g, Number(target.dataset.index));
  }, true);
}


/* ============================================
   11c. SEASONS
   The watercolour tin (bottom left, homepage) switches the site
   between fall, winter, spring and summer (styles.css SEASONS). The
   first season comes from index.html's <head> (the visitor's choice,
   or today's date). The tin hides below the corner with its brush's
   handle peeking out. Hovering the brush pulls the tin out while the
   pointer stays; clicking, tapping or pressing it (a disclosure
   button) keeps it out until a click elsewhere or Escape. Clicking a
   pan (or Enter/Space) switches the season, remembered for next
   time. The page cross-fades into the new colours and one small
   splash blooms from the pan.
   ============================================ */

function setupSeasons() {
  const palette = document.querySelector('.season-palette');
  if (!palette) return;
  const pans = [...palette.querySelectorAll('.season-pan')];
  const nameEl = palette.querySelector('.season-name');
  const root = document.documentElement;
  const names = { fall: 'Fall', winter: 'Winter', spring: 'Spring', summer: 'Summer' };

  // The torn, wet edge for the splash: turbulence displacing the disc.
  if (!document.getElementById('wet-edge')) {
    document.body.insertAdjacentHTML('beforeend', `
      <svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">
        <filter id="wet-edge" x="-20%" y="-20%" width="140%" height="140%">
          <feTurbulence type="fractalNoise" baseFrequency="0.04" numOctaves="3" seed="7" result="noise"/>
          <feDisplacementMap in="SourceGraphic" in2="noise" scale="26" xChannelSelector="R" yChannelSelector="G"/>
          <feGaussianBlur stdDeviation="2"/>
        </filter>
      </svg>`);
  }

  const mark = () => pans.forEach((p) => p.setAttribute('aria-pressed', p.dataset.season === root.dataset.season ? 'true' : 'false'));
  mark();

  function splash(from) {
    if (state.reducedMotion || state.quietMode) return;
    const r = from.getBoundingClientRect();
    const el = document.createElement('div');
    el.className = 'season-splash';
    el.setAttribute('aria-hidden', 'true');
    el.style.left = `${r.left + r.width / 2}px`;
    el.style.top = `${r.top + r.height / 2}px`;
    el.style.setProperty('--paint', getComputedStyle(from).getPropertyValue('--paint'));
    document.body.appendChild(el);
    el.addEventListener('animationend', () => el.remove(), { once: true });
  }

  let pigmentTimer = 0;
  function choose(pan) {
    const season = pan.dataset.season;
    if (root.dataset.season === season) return;
    const apply = () => {
      root.setAttribute('data-season', season);
      mark();
      splash(pan);
    };
    // The browser cross-fades a snapshot of the page into the new
    // colours on the GPU; without view transitions it just switches.
    if (document.startViewTransition && !state.reducedMotion && !state.quietMode) {
      root.classList.add('season-switch');
      document.startViewTransition(apply).finished.finally(() => root.classList.remove('season-switch'));
    } else {
      apply();
    }
    try { localStorage.setItem('season', season); } catch (_) {}
    // Once the colours have settled, repaint the click watercolour.
    clearTimeout(pigmentTimer);
    pigmentTimer = setTimeout(refreshSplashPigments, 1500);
  }

  const showName = (pan) => { nameEl.textContent = names[pan.dataset.season]; nameEl.classList.add('is-on'); };
  const hideName = () => nameEl.classList.remove('is-on');
  pans.forEach((pan) => {
    pan.addEventListener('pointerenter', () => showName(pan));
    pan.addEventListener('pointerleave', hideName);
    pan.addEventListener('focus', () => showName(pan));
    pan.addEventListener('blur', hideName);
    pan.addEventListener('click', () => choose(pan));
  });

  const handle = palette.querySelector('.season-handle');
  const setOpen = (open) => {
    palette.classList.toggle('is-open', open);
    handle.setAttribute('aria-expanded', open ? 'true' : 'false');
  };
  handle.addEventListener('click', () => setOpen(!palette.classList.contains('is-open')));
  document.addEventListener('pointerdown', (e) => {
    if (!palette.contains(e.target)) setOpen(false);
  });
  palette.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || !palette.classList.contains('is-open')) return;
    setOpen(false);
    handle.focus();
  });
}


/* ============================================
   PAINT SPLASH ON PRESS
   Pressing the hero card, the top bar or the footer (anywhere but
   their links and buttons) bursts colourful paint from that spot,
   behind the content, with a soft chime. Mouse and trackpad sizes
   only (768px and up), and never with Motion paused; with reduced
   motion the chime plays but no paint moves.
   ============================================ */

const SPLASH_PRESS_AREAS = '.hero-content, .site-nav, footer';

function setupPressSplash() {
  if (window.innerWidth < 768) return;

  const layer = document.createElement('div');
  layer.className = 'press-splash-layer';
  layer.setAttribute('aria-hidden', 'true');
  document.body.appendChild(layer);

  // Warm aurora colors: orange, coral, honey, clay (see --pop-* tokens)
  const colors = ['blob-orange', 'blob-coral', 'blob-yellow', 'blob-clay'];

  // Create delicate wind chime-like sound with resonance
  function playChime() {
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const now = audioCtx.currentTime;
      const masterGain = audioCtx.createGain();
      masterGain.connect(audioCtx.destination);
      masterGain.gain.setValueAtTime(0.12, now);
      masterGain.gain.exponentialRampToValueAtTime(0.01, now + 2);
      
      // Wind chime tones - pure, resonant bell-like notes
      const chimes = [
        { freq: 440, start: 0, duration: 1.5 },      // A4 - main tone
        { freq: 660, start: 0.05, duration: 1.3 },   // E5 - harmonic
        { freq: 293, start: 0.1, duration: 1.8 }     // D4 - bass resonance
      ];
      
      chimes.forEach(({ freq, start, duration }) => {
        const osc = audioCtx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + start);
        
        const oscillatorGain = audioCtx.createGain();
        oscillatorGain.gain.setValueAtTime(0.3, now + start);
        oscillatorGain.gain.exponentialRampToValueAtTime(0.05, now + start + duration);
        
        osc.connect(oscillatorGain);
        oscillatorGain.connect(masterGain);
        osc.start(now + start);
        osc.stop(now + start + duration);
      });
    } catch (e) {
      // Silently fail if audio context is not available
    }
  }

  // Bubble phase, so presses that already do something (the footer
  // name's hidden poem stops propagation) don't splash as well.
  document.addEventListener('click', (e) => {
    if (state.quietMode) return;
    if (!e.target.closest(SPLASH_PRESS_AREAS)) return;
    if (e.target.closest(SPLASH_CLICK_INTERACTIVE_SELECTOR)) return;

    playChime();
    if (state.reducedMotion) return;

    // 3-5 blobs around the press, cascading 80ms apart
    const blobCount = 3 + Math.floor(Math.random() * 3);
    for (let i = 0; i < blobCount; i++) {
      setTimeout(() => {
        const size = 260 + Math.random() * 180;
        const blob = document.createElement('div');
        blob.className = `aurora-blob ${colors[Math.floor(Math.random() * colors.length)]}`;
        blob.style.left = `${e.clientX + (Math.random() - 0.5) * 160}px`;
        blob.style.top = `${e.clientY + (Math.random() - 0.5) * 120}px`;
        blob.style.width = `${size}px`;
        blob.style.height = `${size}px`;
        layer.appendChild(blob);
        // The expand-and-fade animation lasts 2 seconds
        setTimeout(() => blob.remove(), 2000);
      }, i * 80);
    }
  });
}




/* ============================================
   20. WRITING — STACKED CARD DECK
   The chips above it filter by topic and sort by date, using
   data-topic and data-date (YYYY-MM) on each card. Cards left out
   are hidden; the deck, dots and counter cover only the rest.
   ============================================ */

function setupWritingDeck() {
  const stack = document.getElementById('writing-stack');
  if (!stack) return;

  const cards = [...stack.querySelectorAll('.deck-card')];
  const filters = document.querySelector('.writing-filters');
  let deck = [...cards]; // the cards on show, in deck order
  let topic = 'all';
  let sort = 'newest';
  const prevBtn = stack.querySelector('.deck-prev');
  const nextBtn = stack.querySelector('.deck-next');
  const dotsContainer = stack.querySelector('.deck-dots');
  const viewport = stack.querySelector('.deck-viewport');

  if (!cards.length || !dotsContainer || !viewport) return;

  let activeIndex = 0;
  let isAnimating = false;
  let lastMove = performance.now();

  // "3 / 8" counter, shown on phones where the dots are too small to tap
  let counter = stack.querySelector('.deck-count');
  if (!counter) {
    counter = document.createElement('p');
    counter.className = 'deck-count';
    counter.setAttribute('aria-live', 'polite');
    dotsContainer.after(counter);
  }

  function buildDots() {
    dotsContainer.innerHTML = '';
    deck.forEach((_, i) => {
      const dot = document.createElement('button');
      dot.type = 'button';
      dot.className = 'deck-dot';
      dot.setAttribute('role', 'tab');
      dot.setAttribute('aria-label', `Go to article ${i + 1}`);
      dot.addEventListener('click', () => goTo(i));
      dotsContainer.appendChild(dot);
    });
  }

  function updatePositions() {
    const count = deck.length;
    deck.forEach((card, i) => {
      // Skip the card currently exiting — it manages its own state
      if (card.classList.contains('deck-exit')) return;

      let pos = (i - activeIndex + count) % count;
      const maxVisible = 2;
      const finalPos = pos > maxVisible ? -1 : pos;
      card.setAttribute('data-deck-pos', finalPos);
      card.setAttribute('tabindex', finalPos === 0 ? '0' : '-1');
      card.setAttribute('aria-hidden', finalPos === 0 ? 'false' : 'true');
    });

    [...dotsContainer.children].forEach((dot, i) => {
      dot.classList.toggle('active', i === activeIndex);
      dot.setAttribute('aria-selected', i === activeIndex ? 'true' : 'false');
    });

    counter.textContent = `${activeIndex + 1} / ${deck.length}`;
    // Don't announce every automatic turn, only ones the reader makes.
    counter.setAttribute('aria-live', autoplaying() ? 'off' : 'polite');
  }

  function goTo(index) {
    if (isAnimating) return;
    const prevIndex = activeIndex;
    activeIndex = (index + deck.length) % deck.length;
    if (prevIndex === activeIndex) return;
    lastMove = performance.now();

    isAnimating = true;
    const leavingCard = deck[prevIndex];

    // Remove from stack positioning and apply exit animation
    leavingCard.removeAttribute('data-deck-pos');
    leavingCard.classList.add('deck-exit');

    // Update all remaining cards immediately
    updatePositions();

    setTimeout(() => {
      leavingCard.classList.remove('deck-exit');
      isAnimating = false;
      // Gives it a hidden position in the new stack order (and copes
      // with a filter change made while it was leaving).
      updatePositions();
    }, 400);
  }

  // Newest or oldest first; cards from the same month keep page order.
  function applyFilters() {
    const dir = sort === 'newest' ? -1 : 1;
    deck = cards
      .filter((card) => topic === 'all' || card.dataset.topic === topic)
      .sort((a, b) => dir * (a.dataset.date || '').localeCompare(b.dataset.date || ''));
    cards.forEach((card) => {
      card.hidden = !deck.includes(card);
      card.classList.remove('deck-exit');
      if (card.hidden) {
        card.setAttribute('data-deck-pos', '-1');
        card.setAttribute('tabindex', '-1');
        card.setAttribute('aria-hidden', 'true');
      }
    });
    activeIndex = 0;
    isAnimating = false;
    lastMove = performance.now();
    // One card left: nothing to flip through.
    stack.classList.toggle('is-single', deck.length < 2);
    buildDots();
    updatePositions();
  }

  filters?.addEventListener('click', (e) => {
    const chip = e.target.closest('.filter-chip');
    if (!chip) return;
    if (chip.dataset.topic) topic = chip.dataset.topic;
    if (chip.dataset.sort) sort = chip.dataset.sort;
    filters.querySelectorAll('.filter-chip').forEach((c) => {
      const on = c.dataset.topic ? c.dataset.topic === topic : c.dataset.sort === sort;
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    applyFilters();
  });

  function next() { goTo(activeIndex + 1); }
  function prev() { goTo(activeIndex - 1); }

  prevBtn?.addEventListener('click', prev);
  nextBtn?.addEventListener('click', next);

  // Card click: advance if not front, open if front
  cards.forEach((card) => {
    card.addEventListener('click', () => {
      if (card.classList.contains('deck-exit')) return;
      const pos = card.getAttribute('data-deck-pos');
      if (pos !== '0') { goTo(deck.indexOf(card)); return; }
      activateCard(card);
    });

    card.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowLeft')  { e.preventDefault(); prev(); return; }
      if (e.key === 'ArrowRight') { e.preventDefault(); next(); return; }
      if ((e.key === 'Enter' || e.key === ' ') && card.getAttribute('data-deck-pos') === '0') {
        e.preventDefault();
        activateCard(card);
      }
    });
  });

  function activateCard(card) {
    const externalUrl = card.dataset.external;
    if (externalUrl) {
      window.open(externalUrl, '_blank', 'noopener,noreferrer');
      return;
    }
    const modalId = card.dataset.modal;
    if (modalId) openModal(modalId, card);
  }

  // Touch / drag swipe
  let touchStartX = 0;
  viewport.addEventListener('touchstart', (e) => {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });

  viewport.addEventListener('touchend', (e) => {
    const deltaX = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(deltaX) > 48) {
      deltaX < 0 ? next() : prev();
    }
  }, { passive: true });

  // Autoplay: the next article every 2 seconds. It pauses while the
  // deck is hovered or focused, and while it's off screen or the tab
  // is hidden; it never runs with reduced motion or the site's Motion
  // toggle off. That toggle is the pause control (WCAG 2.2.2).
  const DECK_INTERVAL = 2000;
  let hovered = false;
  let inView = false;

  function autoplaying() { return !state.reducedMotion && !state.quietMode; }

  stack.addEventListener('mouseenter', () => { hovered = true; });
  stack.addEventListener('mouseleave', () => { hovered = false; lastMove = performance.now(); });
  stack.addEventListener('focusin', () => { hovered = true; });
  stack.addEventListener('focusout', (e) => {
    if (!stack.contains(e.relatedTarget)) { hovered = false; lastMove = performance.now(); }
  });
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }, { threshold: 0.4 }).observe(stack);

  setInterval(() => {
    if (!autoplaying() || hovered || !inView || document.hidden) return;
    if (performance.now() - lastMove >= DECK_INTERVAL) next();
  }, 250);

  applyFilters();
}


/* ============================================
   20b. MORE PROJECTS FILTER
   The chips above the list show one type of project at a time
   (data-type on each chip and list item).
   ============================================ */

function setupMoreProjects() {
  const wrap = document.querySelector('.more-projects');
  if (!wrap) return;
  const chips = [...wrap.querySelectorAll('.filter-chip')];
  const items = [...wrap.querySelectorAll('.more-list li')];

  wrap.addEventListener('click', (e) => {
    const chip = e.target.closest('.filter-chip');
    if (!chip) return;
    const type = chip.dataset.type;
    chips.forEach((c) => c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'));
    items.forEach((li) => { li.hidden = type !== 'all' && li.dataset.type !== type; });
  });
}


/* ============================================
   20c. CONTACT QUOTES
   The quotes beside the photo take turns every 7 seconds, in an order
   shuffled on each visit. They pause while hovered, off screen or in a
   hidden tab. With reduced motion or the Motion toggle off they hold
   still on one quote picked at random (that toggle is the pause
   control, WCAG 2.2.2).
   ============================================ */

const QUOTE_INTERVAL = 7000;

function setupContactQuotes() {
  const wrap = document.querySelector('.about-quotes');
  if (!wrap) return;
  const quotes = [...wrap.querySelectorAll('.about-quote')];
  if (quotes.length < 2) return;

  // Fisher-Yates shuffle
  const order = quotes.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [order[i], order[j]] = [order[j], order[i]];
  }

  let turn = 0;
  let hovered = false;
  let inView = false;
  let lastTurn = performance.now();

  // Only the quote on show is exposed to screen readers.
  function show(k) {
    quotes.forEach((q, i) => {
      q.classList.toggle('is-active', i === k);
      if (i === k) q.removeAttribute('aria-hidden');
      else q.setAttribute('aria-hidden', 'true');
    });
  }
  show(order[0]);

  wrap.addEventListener('mouseenter', () => { hovered = true; });
  wrap.addEventListener('mouseleave', () => { hovered = false; lastTurn = performance.now(); });
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; }, { threshold: 0.5 }).observe(wrap);

  setInterval(() => {
    if (state.reducedMotion || state.quietMode || hovered || !inView || document.hidden) return;
    if (performance.now() - lastTurn < QUOTE_INTERVAL) return;
    turn = (turn + 1) % order.length;
    show(order[turn]);
    lastTurn = performance.now();
  }, 250);
}


/* ============================================
   21. RESUME MODAL
   Every [data-action="view-resume"] button (nav, footer) opens one
   modal with a Download button. Built here rather than in each page,
   so case studies get it too. Runs before setupModals, which wires
   up its close button and backdrop.
   ============================================ */

const RESUME_PDF_URL = '/Uma_Dhamija_Resume.pdf?v=20261201';

// Whether this browser can show the PDF inside the modal. Where it
// can't, the modal offers Open Resume (new tab) beside Download.
// Needs a built-in PDF viewer (Android Chrome has none; older browsers
// without pdfViewerEnabled fall back to a phone check) and room to
// read a full page.
function canShowPdfInline() {
  const hasViewer = navigator.pdfViewerEnabled ?? !/iPhone|iPad|iPod|Android/i.test(navigator.userAgent);
  return hasViewer && window.innerWidth >= 640;
}

// The browser's own PDF toolbar and page sidebar are hidden
// (#toolbar=0&navpanes=0): they repeated the file name, download
// button and the page.
function buildResumeModal(showInline) {
  const modal = document.createElement('div');
  modal.className = 'modal modal-resume';
  modal.id = 'resume-modal';
  modal.setAttribute('aria-labelledby', 'resume-modal-title');
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-hidden', 'true');

  const body = showInline
    ? `<div class="resume-viewer">
         <iframe src="${RESUME_PDF_URL}#toolbar=0&navpanes=0&view=FitH" title="Uma Dhamija Resume" class="resume-iframe" loading="lazy"></iframe>
       </div>`
    : `<div class="resume-mobile-fallback">
         <p>On this device the PDF reads best in its own tab.</p>
         <a href="${RESUME_PDF_URL}" target="_blank" rel="noopener noreferrer" class="btn btn-primary">
           <span>Open Resume</span>
           <i class="fas fa-arrow-up-right-from-square" aria-hidden="true"></i>
         </a>
       </div>`;

  modal.innerHTML = `
    <div class="modal-content resume-modal-content" role="document">
      <div class="resume-modal-top">
        <h2 id="resume-modal-title">Resume</h2>
        <a href="${RESUME_PDF_URL}" download class="btn btn-secondary" aria-label="Download resume PDF">
          <span>Download</span>
          <i class="fas fa-download" aria-hidden="true"></i>
        </a>
        <button class="modal-close" aria-label="Close resume">&times;</button>
      </div>
      ${body}
    </div>
  `;
  dom.body.appendChild(modal);
  return modal;
}

function setupResumeModal() {
  const triggers = document.querySelectorAll('[data-action="view-resume"]');
  if (!triggers.length) return;

  const modal = buildResumeModal(canShowPdfInline());

  triggers.forEach(btn => {
    btn.addEventListener('click', (e) => {
      e.preventDefault();
      // The phone menu closes on this click, so focus returns to the
      // menu button (still visible) when the modal closes
      const fromPhoneMenu = btn.closest('.nav-links') && dom.navToggle?.offsetParent;
      openModal(modal.id, fromPhoneMenu ? dom.navToggle : btn);
    });
  });
}


/* ============================================
   22. QUIET-MODE ICON — play/pause toggle
   ============================================ */

function updateQuietIcon() {
  const quietToggle = dom.quietToggle;
  if (!quietToggle) return;

  const icon = quietToggle.querySelector('i');
  if (!icon) return;

  if (state.quietMode) {
    icon.className = 'fas fa-play';
    quietToggle.setAttribute('aria-label', 'Resume animations');
  } else {
    icon.className = 'fas fa-pause';
    quietToggle.setAttribute('aria-label', 'Pause animations');
  }
}


/* ============================================
   16a. INTRO LOADING SCREEN
   Types out Uma's intro text on first visit per
   session, then fades to reveal the bio.

   Flow:
   1. Inline <script> in <head> adds html.intro-skip
      immediately if sessionStorage says already seen.
   2. setupIntroScreen() bails early if skip class
      is present OR if reduced-motion is active.
   3. Otherwise: types text char-by-char, then fades.
   4. Any click (or Skip button) completes immediately.
   5. sessionStorage key set before fade starts.
   ============================================ */

function setupIntroScreen() {
  const screen = document.getElementById('intro-screen');
  if (!screen) return;

  // Skip for reduced-motion users (purely decorative). Phones get it
  // too: it plays once per session and any tap skips it.
  if (state.reducedMotion) {
    screen.classList.add('intro-hidden');
    return;
  }

  // Already seen this session (set by inline script in <head>)
  if (document.documentElement.classList.contains('intro-skip')) {
    screen.classList.add('intro-hidden');
    return;
  }

  const typedEl = document.getElementById('intro-typed');
  const cursor  = screen.querySelector('.intro-cursor');
  const skipBtn = screen.querySelector('.intro-skip-btn');

  const TEXT      = 'Designing technology for better services';
  const CHAR_MS   = 50;   // ms per character (about 2s to type the line)
  const END_PAUSE = 1300; // ms to hold completed text before fading

  let isDone  = false;
  let isFading = false;

  function fadeOut() {
    if (isFading) return;
    isFading = true;
    try { sessionStorage.setItem('intro-seen', 'true'); } catch (_) {}
    screen.classList.add('intro-fade');
    screen.addEventListener('transitionend', (e) => {
      if (e.propertyName === 'opacity') screen.classList.add('intro-hidden');
    }, { once: true });
  }

  function finish() {
    if (isDone) return;
    isDone = true;
    if (typedEl) typedEl.textContent = TEXT;
    if (cursor)  cursor.classList.add('intro-cursor-done');
    fadeOut();
  }

  let charIndex = 0;

  function typeNext() {
    if (isDone) return;
    charIndex++;
    if (typedEl) typedEl.textContent = TEXT.slice(0, charIndex);

    if (charIndex < TEXT.length) {
      window.setTimeout(typeNext, CHAR_MS);
    } else {
      isDone = true;
      if (cursor) cursor.classList.add('intro-cursor-done');
      window.setTimeout(fadeOut, END_PAUSE);
    }
  }

  skipBtn?.addEventListener('click', (e) => { e.stopPropagation(); finish(); });
  screen.addEventListener('click', finish, { once: true });

  window.setTimeout(typeNext, 350);
}


/* ============================================
   16b. LANDING
   Every fresh visit opens at the top, on the bio.
   "View Case Studies" in the hero points down to
   the work. Exception: coming back from a case
   study, where the inline script in index.html's
   <head> has already restored the reader's spot.
   ============================================ */

function setupLanding() {
  // Stop the browser restoring an old scroll position on reload, so
  // the page always opens on the bio.
  if ('scrollRestoration' in history) {
    history.scrollRestoration = 'manual';
  }
}



/* ============================================
   18. INIT
   Load → Apply prefs → Wire up all modules → Start loop.
   Order matters: prefs before controls, loop last.
   ============================================ */

/* ============================================
   BOTTLE MODE (opt-in easter egg)
   The bottle button (nav icon; "Bottle mode" in the phone menu) loads
   css/bottle.css and js/bottle.js the first time it's pressed, so the
   homepage never pays for them. If they haven't arrived within 5
   seconds, the visitor simply stays on the regular site and is told
   so. The regular homepage is always the default.
   ============================================ */

function setupBottleMode() {
  const triggers = [...document.querySelectorAll('[data-action="bottle-mode"]')];
  if (!triggers.length) return;

  const LOAD_LIMIT = 5000;
  let loading = null;

  const loadFile = (tag, url) => new Promise((resolve, reject) => {
    const node = document.createElement(tag);
    if (tag === 'link') { node.rel = 'stylesheet'; node.href = url; }
    else { node.src = url; node.async = true; }
    node.onload = resolve;
    node.onerror = () => { node.remove(); reject(new Error(`Couldn't load ${url}`)); };
    document.head.appendChild(node);
  });

  const load = () => {
    loading ??= Promise.all([loadFile('link', 'css/bottle.css'), loadFile('script', 'js/bottle.js')])
      .catch(err => { loading = null; throw err; });
    return loading;
  };

  // iOS only lets a page use the motion sensors after asking, and only
  // from a tap, so ask now, while the bottle loads.
  const askForMotion = () => {
    const DM = window.DeviceMotionEvent;
    if (!DM || typeof DM.requestPermission !== 'function') return;
    if (window.matchMedia('(pointer: fine)').matches || window.__bottleMotion) return;
    window.__bottleMotion = DM.requestPermission().catch(() => 'denied');
  };

  triggers.forEach(btn => {
    btn.addEventListener('click', () => {
      askForMotion();
      btn.setAttribute('aria-busy', 'true');
      btn.classList.add('is-loading');
      const tooSlow = new Promise((_, reject) => setTimeout(() => reject(new Error('slow')), LOAD_LIMIT));
      Promise.race([load(), tooSlow])
        .then(() => {
          // A button in the closed phone menu can't take focus back, so
          // focus returns to the menu button instead.
          const inMenu = btn.closest('.nav-links');
          window.BottleMode.open(btn, inMenu ? dom.navToggle : btn);
        })
        .catch(() => showSiteToast('The bottle is taking a while to load, so here\'s the regular site. Try again in a moment.'))
        .finally(() => {
          btn.removeAttribute('aria-busy');
          btn.classList.remove('is-loading');
        });
    });
  });
}

// A short, polite message at the bottom of the screen
function showSiteToast(text) {
  let toast = document.getElementById('site-toast');
  if (!toast) {
    toast = document.createElement('p');
    toast.id = 'site-toast';
    toast.className = 'site-toast';
    toast.setAttribute('role', 'status');
    document.body.appendChild(toast);
  }
  toast.textContent = text;
  toast.classList.add('is-visible');
  clearTimeout(showSiteToast.timer);
  showSiteToast.timer = setTimeout(() => toast.classList.remove('is-visible'), 6000);
}

function init() {
  // Apply saved user preferences before anything renders
  loadPreferences();

  // Show intro screen (fades to reveal the bio at the top of the page)
  setupIntroScreen();

  // Wire up all interactions
  setupMouseTracking();
  setupWaterWake();
  setupHeroObserver();
  setupNavScroll();
  setupMobileNav();
  setupActiveLinks();
  setupScrollReveal();
  setupAccessibilityControls();
  setupSmoothScroll();
  setupProjectImageLightbox();
  setupResumeModal();      // builds its modal, so it runs before setupModals
  setupModals();
  setupContactSubmissionFlow();
  setupExplorationGallery();
  setupWritingDeck();      // replaces setupWritingCarousel
  setupMoreProjects();
  setupImpactRotation();
  setupSeasons();
  setupContactQuotes();
  setupScrollTopButton();
  setupViewportMaintenance();
  setupTiltCards();
  setupLanding();
  setupLiquidMetal();
  setupPressSplash();
  setupSplashField();
  setupBottleMode();
  updateQuietIcon();

  // Start the single animation loop (it sleeps whenever nothing moves)
  wakeBackgroundLoop();

  // Tells index.html's safety net that the page came up properly.
  window.__siteReady = true;
}

// Run when DOM is ready
document.readyState === 'loading'
  ? document.addEventListener('DOMContentLoaded', init)
  : init();
