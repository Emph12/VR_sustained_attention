/* Page behaviour: section dropdown, progress line, glossary, gallery walk, diagram. */
(function () {
  const root = document.documentElement;
  root.classList.remove('no-js');
  root.classList.add('js');

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const sections = Array.from(document.querySelectorAll('[data-section]'));
  const sectionColors = ['#ff3d6e', '#4dffa0', '#5f82ff', '#ffe45c', '#eef0fb'];

  /* ---------------- Current section (top-left) ---------------- */
  const toggle = document.querySelector('.section-toggle');
  const menu = document.getElementById('section-menu');
  const current = document.querySelector('.section-current');
  const numEl = current.querySelector('[data-num]');
  const titleEl = current.querySelector('[data-title]');
  const menuLinks = Array.from(menu.querySelectorAll('a'));
  const progressFill = document.querySelector('.progress-fill');

  let active = -2;
  window.__currentSection = -1;

  function setActive(index) {
    if (index === active) return;
    active = index;
    window.__currentSection = index;
    if (index < 0) {
      numEl.textContent = '';
      titleEl.textContent = 'Contents';
    } else {
      numEl.textContent = String(index + 1);
      titleEl.textContent = sections[index].dataset.title;
      current.style.setProperty('--sec-color', sectionColors[index]);
    }
    current.classList.remove('is-changing');
    void current.offsetWidth; // restart the animation
    current.classList.add('is-changing');
    menuLinks.forEach((a, i) => a.setAttribute('aria-current', i === index ? 'true' : 'false'));
    window.dispatchEvent(new CustomEvent('sectionchange', { detail: { index } }));
  }

  function onScroll() {
    const line = window.innerHeight * 0.4;
    let idx = -1;
    sections.forEach((s, i) => { if (s.getBoundingClientRect().top <= line) idx = i; });
    setActive(idx);

    const max = document.documentElement.scrollHeight - window.innerHeight;
    progressFill.style.transform = `scaleY(${max > 0 ? window.scrollY / max : 0})`;
    updateRows();
  }

  /* ---------------- Dropdown ---------------- */
  function openMenu(focusFirst) {
    menu.hidden = false;
    toggle.setAttribute('aria-expanded', 'true');
    if (focusFirst) (menuLinks[Math.max(active, 0)] || menuLinks[0]).focus();
  }
  function closeMenu(returnFocus) {
    menu.hidden = true;
    toggle.setAttribute('aria-expanded', 'false');
    if (returnFocus) toggle.focus();
  }
  toggle.addEventListener('click', () => (menu.hidden ? openMenu(false) : closeMenu(false)));
  toggle.addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); openMenu(true); }
  });
  menu.addEventListener('keydown', e => {
    const i = menuLinks.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') { e.preventDefault(); menuLinks[(i + 1) % menuLinks.length].focus(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); menuLinks[(i - 1 + menuLinks.length) % menuLinks.length].focus(); }
    if (e.key === 'Escape') closeMenu(true);
    if (e.key === 'Tab') closeMenu(false);
  });
  menuLinks.forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const target = document.querySelector(a.getAttribute('href'));
    closeMenu(false);
    target.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'start' });
    history.replaceState(null, '', a.getAttribute('href'));
  }));
  document.addEventListener('click', e => {
    if (!menu.hidden && !e.target.closest('.section-nav')) closeMenu(false);
  });

  /* ---------------- Glossary pop-ups ---------------- */
  const pop = document.getElementById('term-pop');
  let openTerm = null;

  function showTerm(btn) {
    const entry = document.getElementById('def-' + btn.dataset.term);
    if (!entry) return;
    pop.innerHTML = `<strong>${entry.querySelector('dt').textContent}</strong>${entry.querySelector('dd').innerHTML}`;
    pop.hidden = false;
    if (openTerm && openTerm !== btn) openTerm.setAttribute('aria-expanded', 'false');
    openTerm = btn;
    btn.setAttribute('aria-expanded', 'true');
    btn.setAttribute('aria-describedby', 'term-pop');

    const r = btn.getBoundingClientRect();
    const pw = pop.offsetWidth, ph = pop.offsetHeight;
    let left = Math.min(Math.max(12, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 12);
    let top = r.bottom + 10;
    if (top + ph > window.innerHeight - 12) top = r.top - ph - 10;
    pop.style.left = left + 'px';
    pop.style.top = top + 'px';
  }
  function hideTerm() {
    if (!openTerm) return;
    openTerm.setAttribute('aria-expanded', 'false');
    openTerm.removeAttribute('aria-describedby');
    openTerm = null;
    pop.hidden = true;
  }

  document.querySelectorAll('.term').forEach(btn => {
    btn.setAttribute('aria-expanded', 'false');
    btn.addEventListener('click', e => {
      e.stopPropagation();
      showTerm(btn); // hover may already have opened it; a click keeps it open
    });
    btn.addEventListener('mouseenter', () => showTerm(btn));
    btn.addEventListener('focus', () => showTerm(btn));
    btn.addEventListener('blur', () => setTimeout(() => {
      if (!pop.contains(document.activeElement)) hideTerm();
    }, 120));
  });
  pop.addEventListener('mouseleave', hideTerm);
  document.addEventListener('click', e => { if (!e.target.closest('.term-pop')) hideTerm(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') hideTerm(); });
  window.addEventListener('scroll', hideTerm, { passive: true });
  document.querySelectorAll('.term').forEach(btn => btn.addEventListener('mouseleave', () => {
    setTimeout(() => { if (!pop.matches(':hover') && document.activeElement !== btn) hideTerm(); }, 180);
  }));

  /* Glossary dialog */
  const dialog = document.querySelector('.glossary');
  document.querySelector('.glossary-open').addEventListener('click', () => dialog.showModal());
  dialog.querySelector('.glossary-close').addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', e => { if (e.target === dialog) dialog.close(); });

  /* ---------------- Gallery rows ----------------
     Laptops: each row pins and vertical scrolling walks it sideways.
     Phones / reduced motion: rows scroll sideways with swipe or the arrow buttons. */
  const rows = Array.from(document.querySelectorAll('.gallery-row')).map(row => ({
    row, track: row.querySelector('.row-scroller'), travel: 0,
  }));
  let walk = false;
  function layoutRows() {
    walk = window.innerWidth > 720 && !reduceMotion.matches;
    rows.forEach(r => {
      r.row.classList.toggle('is-walk', walk);
      r.track.style.transform = '';
      if (!walk) { r.row.style.height = ''; return; }
      r.travel = Math.max(0, r.track.scrollWidth - r.row.querySelector('.row-pin').clientWidth + 80);
      r.row.style.height = (window.innerHeight + r.travel) + 'px';
    });
    updateRows();
  }
  function updateRows() {
    if (!walk) return;
    rows.forEach(r => {
      const p = Math.min(1, Math.max(0, -r.row.getBoundingClientRect().top / (r.travel || 1)));
      r.track.style.transform = `translate3d(${-p * r.travel}px,0,0)`;
    });
  }
  rows.forEach(r => r.row.querySelectorAll('.row-nav button').forEach(b => b.addEventListener('click', () => {
    const step = r.track.querySelector('.exhibit').offsetWidth + 40;
    r.track.scrollBy({ left: Number(b.dataset.dir) * step, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  })));

  /* ---------------- YouTube: load the player only when clicked ---------------- */
  document.querySelectorAll('.yt').forEach(a => a.addEventListener('click', e => {
    e.preventDefault();
    const f = document.createElement('iframe');
    f.src = 'https://www.youtube-nocookie.com/embed/' + a.dataset.yt + '?autoplay=1&rel=0';
    f.title = 'YouTube video';
    f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    f.allowFullscreen = true;
    f.referrerPolicy = 'strict-origin-when-cross-origin';
    a.replaceWith(f);
  }));

  /* ---------------- Image pop-ups ---------------- */
  document.querySelectorAll('[data-open-dialog]').forEach(btn => {
    const d = document.getElementById(btn.dataset.openDialog);
    btn.addEventListener('click', () => d.showModal());
    d.querySelector('.dialog-close').addEventListener('click', () => d.close());
    d.addEventListener('click', e => { if (e.target === d) d.close(); });
  });

  /* ---------------- Workflow: covered parts revealed on click ---------------- */
  const spots = Array.from(document.querySelectorAll('.flow-fig .spot'));
  const details = Array.from(document.querySelectorAll('.details [data-detail]'));
  function showDetail(name) {
    details.forEach(d => d.classList.toggle('is-active', d.dataset.detail === name));
  }
  spots.forEach(s => s.addEventListener('click', () => {
    spots.forEach(o => o.setAttribute('aria-pressed', o === s ? 'true' : 'false'));
    s.classList.add('is-revealed');
    showDetail(s.dataset.node);
  }));
  const revealAll = document.querySelector('.reveal-all');
  if (revealAll) revealAll.addEventListener('click', () => {
    const covering = revealAll.getAttribute('aria-pressed') === 'true';
    spots.forEach(s => s.classList.toggle('is-revealed', !covering));
    revealAll.setAttribute('aria-pressed', covering ? 'false' : 'true');
    revealAll.textContent = covering ? 'Reveal all' : 'Cover all';
  });
  showDetail('empty');

  /* ---------------- Wire up ---------------- */
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { onScroll(); ticking = false; });
  }, { passive: true });
  window.addEventListener('resize', () => { layoutRows(); onScroll(); });
  window.addEventListener('load', () => { layoutRows(); onScroll(); });
  layoutRows();
  onScroll();
})();
