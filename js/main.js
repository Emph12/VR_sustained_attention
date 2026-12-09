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
    updateGallery();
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

  /* ---------------- Gallery: vertical scroll walks sideways ---------------- */
  const gallery = document.querySelector('.gallery');
  const track = gallery.querySelector('.gallery-track');
  const meter = gallery.querySelector('.gallery-meter span');
  let walk = false, travel = 0;

  function layoutGallery() {
    walk = window.innerWidth >= 860 && !reduceMotion.matches;
    gallery.classList.toggle('is-stacked', !walk);
    if (!walk) { gallery.style.height = ''; track.style.transform = ''; return; }
    travel = Math.max(0, track.scrollWidth - window.innerWidth);
    gallery.style.height = (window.innerHeight + travel) + 'px';
    updateGallery();
  }
  function updateGallery() {
    if (!walk) return;
    const top = gallery.getBoundingClientRect().top;
    const p = Math.min(1, Math.max(0, -top / (travel || 1)));
    track.style.transform = `translate3d(${-p * travel}px,0,0)`;
    meter.style.transform = `scaleX(${p})`;
  }
  // keyboard users tabbing into an off-screen exhibit: scroll the page so it comes into view
  track.addEventListener('focusin', e => {
    if (!walk) return;
    const item = e.target.closest('.exhibit, .room');
    if (!item) return;
    const offset = item.offsetLeft - window.innerWidth * 0.2;
    const p = Math.min(1, Math.max(0, offset / (travel || 1)));
    window.scrollTo({ top: gallery.offsetTop + p * travel, behavior: 'auto' });
  });

  /* ---------------- Diagram ---------------- */
  const nodes = Array.from(document.querySelectorAll('.diagram .node'));
  const details = Array.from(document.querySelectorAll('.details [data-detail]'));
  function selectNode(name) {
    nodes.forEach(n => n.setAttribute('aria-pressed', n.dataset.node === name ? 'true' : 'false'));
    details.forEach(d => d.classList.toggle('is-active', d.dataset.detail === name));
  }
  nodes.forEach(n => {
    n.addEventListener('click', () => selectNode(n.dataset.node));
    n.addEventListener('keydown', e => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); selectNode(n.dataset.node); }
    });
  });
  selectNode('vr');

  /* ---------------- Wire up ---------------- */
  let ticking = false;
  window.addEventListener('scroll', () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => { onScroll(); ticking = false; });
  }, { passive: true });
  window.addEventListener('resize', () => { layoutGallery(); onScroll(); });
  reduceMotion.addEventListener?.('change', () => { layoutGallery(); onScroll(); });
  document.fonts?.ready.then(() => { layoutGallery(); onScroll(); });
  layoutGallery();
  onScroll();
})();
