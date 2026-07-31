const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ── Mobile nav ── */
const toggle = document.getElementById('navToggle');
const nav = document.getElementById('nav');
toggle.addEventListener('click', () => {
  const open = document.body.classList.toggle('nav-open');
  toggle.setAttribute('aria-expanded', String(open));
});
nav.querySelectorAll('a').forEach((a) =>
  a.addEventListener('click', () => {
    document.body.classList.remove('nav-open');
    toggle.setAttribute('aria-expanded', 'false');
  })
);

/* ── Reveal on scroll ── */
const revealSel = '.section, .stats__grid li, .project, .vol, .quote blockquote, .timeline li, .press__wall';
const revealables = document.querySelectorAll(revealSel);
revealables.forEach((el) => el.setAttribute('data-reveal', ''));

document.querySelectorAll('.vol').forEach((el, i) => (el.style.transitionDelay = `${i * 80}ms`));
document.querySelectorAll('.stats__grid li').forEach((el, i) => (el.style.transitionDelay = `${i * 90}ms`));
document.querySelectorAll('.timeline li').forEach((el, i) => (el.style.transitionDelay = `${i * 90}ms`));

const revealIO = new IntersectionObserver(
  (entries) => {
    entries.forEach((e) => {
      if (e.isIntersecting) {
        e.target.classList.add('in');
        revealIO.unobserve(e.target);
      }
    });
  },
  { threshold: 0.1, rootMargin: '0px 0px -6% 0px' }
);
revealables.forEach((el) => revealIO.observe(el));

/* ── Animated counters ── */
const counters = document.querySelectorAll('[data-count]');
const countIO = new IntersectionObserver(
  (entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      countIO.unobserve(el);
      const target = parseInt(el.dataset.count, 10);
      const suffix = el.dataset.suffix || '';
      if (reduced) { el.textContent = target + suffix; return; }
      const dur = 1400;
      const t0 = performance.now();
      const tick = (now) => {
        const p = Math.min((now - t0) / dur, 1);
        const eased = 1 - Math.pow(1 - p, 3);
        el.textContent = Math.round(target * eased) + suffix;
        if (p < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  },
  { threshold: 0.5 }
);
counters.forEach((el) => countIO.observe(el));

/* ── Marquee, driven by rAF instead of a CSS animation.
   CSS `animation` gets silently paused by iOS Low Power Mode (and can get
   stuck via sticky :hover on touch), which left the strip frozen on real
   phones. A manual transform loop keeps it running everywhere. ── */
const marqueeTrack = document.querySelector('.marquee__track');
if (marqueeTrack) {
  const marqueeRow = marqueeTrack.querySelector('.marquee__row');
  const LOOP_SECONDS = 38; // matches the previous CSS animation duration
  let loopWidth = 0;
  let marqueeX = 0;
  let lastTick = null;

  function measureMarquee() {
    loopWidth = marqueeRow.getBoundingClientRect().width;
  }
  measureMarquee();
  window.addEventListener('resize', measureMarquee);

  function tickMarquee(now) {
    const dt = lastTick === null ? 0 : (now - lastTick) / 1000;
    lastTick = now;
    if (!reduced && loopWidth > 0) {
      marqueeX -= (loopWidth / LOOP_SECONDS) * dt;
      if (marqueeX <= -loopWidth) marqueeX += loopWidth;
      marqueeTrack.style.transform = `translate3d(${marqueeX.toFixed(2)}px, 0, 0)`;
    }
    requestAnimationFrame(tickMarquee);
  }
  requestAnimationFrame(tickMarquee);
}

/* ── Parallax (offsets cached; recomputed only on resize) ── */
const parallaxEls = Array.from(document.querySelectorAll('[data-parallax]')).map((el) => {
  el.style.willChange = 'transform';
  return { el, k: parseFloat(el.dataset.parallax), mid: 0, h: 0 };
});
/* Parallax only where there is room for it — on narrow screens it would
   push stacked blocks over each other. */
const parallaxOK = () => !reduced && window.innerWidth >= 900;

function measureParallax() {
  parallaxEls.forEach((p) => {
    p.el.style.transform = '';
    const r = p.el.getBoundingClientRect();
    p.h = r.height;
    p.mid = r.top + window.scrollY + r.height / 2;
  });
}

/* ── Sounding line + topbar hide ── */
const progress = document.getElementById('soundingProgress');
const marks = Array.from(document.querySelectorAll('.sounding__marks li'));
const sections = marks.map((m) => document.getElementById(m.dataset.target));
const topbar = document.getElementById('topbar');

let sectionTops = [];
let docMax = 0;
function measureSections() {
  sectionTops = sections.map((s) => (s ? s.offsetTop : 0));
  docMax = document.documentElement.scrollHeight - window.innerHeight;
}

let lastY = 0;
let ticking = false;

function frame() {
  ticking = false;
  const y = window.scrollY;
  const vh = window.innerHeight;

  if (progress) progress.style.height = `${(docMax > 0 ? Math.min(y / docMax, 1) : 0) * 100}%`;

  const mid = y + vh * 0.35;
  let active = 0;
  for (let i = 0; i < sectionTops.length; i++) if (sectionTops[i] <= mid) active = i;
  marks.forEach((m, i) => m.classList.toggle('active', i === active));

  topbar.classList.toggle('solid', y > 40);
  topbar.classList.toggle('hide', y > 500 && y > lastY);
  lastY = y;

  if (parallaxOK()) {
    const center = y + vh / 2;
    for (const p of parallaxEls) {
      if (Math.abs(p.mid - center) > vh + p.h) continue;
      p.el.style.transform = `translate3d(0, ${((p.mid - center) * -p.k).toFixed(1)}px, 0)`;
    }
  }
}

function onScroll() {
  if (!ticking) { ticking = true; requestAnimationFrame(frame); }
}

function remeasure() {
  measureParallax();
  measureSections();
  if (!parallaxOK()) parallaxEls.forEach((p) => (p.el.style.transform = ''));
  frame();
}

window.addEventListener('scroll', onScroll, { passive: true });
window.addEventListener('resize', remeasure);
window.addEventListener('load', remeasure);
remeasure();
