// Element to return focus to when a dialog closes
let lastFocus = null;

/* ═══════════════════════════════════════
   HERO REEL — skip it for reduced motion
═══════════════════════════════════════ */
function initHeroReel() {
  const iframe = document.getElementById('heroVimeo');
  if (!iframe) return;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) iframe.remove();
  else iframe.src = iframe.dataset.src;
}


/* Click + Enter/Space runs open() */
function makeOpenable(el, open) {
  el.tabIndex = 0;
  el.setAttribute('role', 'button');
  el.addEventListener('click', open);
  el.addEventListener('keydown', e => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); open(); }
  });
}


/* ═══════════════════════════════════════
   HIGHLIGHTS — featured:true projects
═══════════════════════════════════════ */
function makeCard(project, index) {
  const card = document.createElement('article');
  card.className = 'project-card';
  card.dataset.index = index;
  card.innerHTML = `
    <div class="poster"><img src="${project.poster}" alt="" loading="lazy" onerror="this.remove()" /></div>
    <p>${project.title}</p>
    <small>${[project.studio, project.year].filter(Boolean).join(', ')}</small>`;
  makeOpenable(card, () => openModal(index));
  return card;
}

function renderProjects() {
  const grid = document.getElementById('featuredGrid');
  PROJECTS.forEach((p, i) => { if (p.featured) grid.appendChild(makeCard(p, i)); });
}


/* ═══════════════════════════════════════
   CREDITS — set like film end credits, grouped by STUDIOS
═══════════════════════════════════════ */
const STUDIOS_PREVIEW = 3;  // studios shown before "Show all"
let creditsFilter = 'all';
let creditsExpanded = false;

function renderCredits() {
  const root = document.getElementById('credits');
  const groups = [...STUDIOS, { name: 'Other credits', dates: '' }].map(s => ({ ...s, rows: [] }));
  PROJECTS.forEach((p, i) => {
    const group = groups.find(g => (p.studio || '').startsWith(g.name)) || groups.at(-1);
    group.rows.push([p, i]);
  });

  groups.filter(g => g.rows.length).forEach(g => {
    const section = document.createElement('section');
    section.className = 'studio';
    section.innerHTML = `<h3>${g.name}</h3><span class="studio-dates">${g.dates}</span>`;
    g.rows.forEach(([p, i]) => {
      const awards = (p.awards || []).map(a => a.split(' — ')[0]).join(', ');
      const row = document.createElement('button');
      row.className = 'credit-row';
      row.dataset.index = i;
      row.innerHTML = `
        <span class="credit-role">${p.role || ''}</span>
        <span class="credit-title">${p.title} <small>${p.year || ''}</small>${awards ? ` <small class="credit-award">${awards}</small>` : ''}</span>`;
      row.addEventListener('click', () => openModal(i));
      section.appendChild(row);
    });
    root.appendChild(section);
  });
}

function updateCredits() {
  let count = 0, studios = 0;
  document.querySelectorAll('.studio').forEach(section => {
    let n = 0;
    section.querySelectorAll('.credit-row').forEach(row => {
      const show = creditsFilter === 'all' || (PROJECTS[row.dataset.index].tags || []).includes(creditsFilter);
      row.classList.toggle('hidden', !show);
      if (show) n++;
    });
    if (n) studios++;
    count += n;
    section.classList.toggle('hidden', !n || (!creditsExpanded && studios > STUDIOS_PREVIEW));
  });

  document.getElementById('creditCount').textContent =
    creditsFilter === 'all' ? `${count} credits` : `${count} of ${PROJECTS.length} credits`;
  const btn = document.getElementById('creditsToggle');
  btn.classList.toggle('hidden', studios <= STUDIOS_PREVIEW);
  btn.setAttribute('aria-expanded', creditsExpanded);
  btn.textContent = creditsExpanded ? 'Show fewer' : `Show all ${count} credits`;
}

function initCredits() {
  const bar = document.getElementById('filterBar');
  FILTERS.forEach(f => {
    const btn = document.createElement('button');
    btn.className   = 'filter-btn' + (f.value === creditsFilter ? ' active' : '');
    btn.textContent = f.label;
    btn.setAttribute('aria-pressed', f.value === creditsFilter);
    btn.addEventListener('click', () => {
      creditsFilter = f.value;
      bar.querySelectorAll('.filter-btn').forEach(b => {
        b.classList.toggle('active', b === btn);
        b.setAttribute('aria-pressed', b === btn);
      });
      updateCredits();
    });
    bar.appendChild(btn);
  });

  document.getElementById('creditsToggle').addEventListener('click', () => {
    creditsExpanded = !creditsExpanded;
    updateCredits();
    if (!creditsExpanded) bar.scrollIntoView({ block: 'start' });
  });
  updateCredits();
}


/* ═══════════════════════════════════════
   MODAL
═══════════════════════════════════════ */
const overlay    = document.getElementById('modalOverlay');
const modalMedia = document.getElementById('modalMedia');
const modalBody  = document.getElementById('modalBody');
let clearTimer;  // pending wipe from closeModal; cancelled when a modal opens

/* YouTube serves a 120px grey stub when a video has no maxres thumbnail */
function thumbFallback(img, id) {
  if (img.naturalWidth > 120) return;
  img.onload = img.onerror = null;
  img.src = `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
}

function openModal(index) {
  clearTimeout(clearTimer);
  const p     = PROJECTS[index];
  const modal = document.getElementById('modal');

  if (p.youtube) {
    modal.classList.remove('modal--poster');
    const thumb = `https://img.youtube.com/vi/${p.youtube}/maxresdefault.jpg`;
    const ytUrl = `https://www.youtube.com/watch?v=${p.youtube}`;
    modalMedia.innerHTML = `
      <a class="yt-preview" href="${ytUrl}" target="_blank" rel="noopener" aria-label="Watch trailer on YouTube">
        <img src="${thumb}" alt="${p.title} trailer" onload="thumbFallback(this, '${p.youtube}')" onerror="thumbFallback(this, '${p.youtube}')" />
        <div class="yt-play-btn">
          <svg viewBox="0 0 68 48" fill="none" xmlns="http://www.w3.org/2000/svg">
            <rect width="68" height="48" rx="10" fill="rgba(0,0,0,0.65)"/>
            <path d="M45 24L27 34V14L45 24Z" fill="white"/>
          </svg>
          <span class="yt-label">Watch on YouTube</span>
        </div>
      </a>`;
  } else if (p.vimeo) {
    modal.classList.remove('modal--poster');
    modalMedia.innerHTML = `
      <iframe
        src="https://player.vimeo.com/video/${p.vimeo}?autoplay=1&color=e9c58a&title=0&byline=0&portrait=0&dnt=1"
        allow="autoplay; fullscreen; picture-in-picture"
        allowfullscreen>
      </iframe>`;
  } else if (p.poster) {
    modal.classList.add('modal--poster');
    modalMedia.innerHTML = `<img src="${p.poster}" alt="${p.title}" />`;
  } else {
    // No media (e.g. unannounced titles): text-only modal
    modal.classList.remove('modal--poster');
    modalMedia.innerHTML = '';
  }

  modalBody.innerHTML = `
    <div class="modal-tags">
      <span class="modal-tag modal-tag-type">${p.type}</span>
      ${p.year ? `<span class="modal-tag modal-tag-year">${p.year}</span>` : ''}
    </div>
    ${(p.awards || (p.award ? [p.award] : [])).slice().sort((a, b) => (b.startsWith('Academy') ? 1 : 0) - (a.startsWith('Academy') ? 1 : 0)).map(a => `<p class="modal-award"><span class="modal-award-star">★</span>${a}</p>`).join('')}
    <h2 class="modal-title" id="modalTitle">${p.title}</h2>
    <p class="modal-role">${[p.role, p.studio].filter(Boolean).join(' &nbsp;·&nbsp; ')}</p>
    ${p.description ? `<p class="modal-description">${p.description}</p>`                        : ''}
    ${p.tools       ? `<p class="modal-tools"><strong>Tools</strong> &nbsp;·&nbsp; ${p.tools}</p>` : ''}
  `;

  overlay.setAttribute('aria-hidden', 'false');
  overlay.classList.add('open');
  lastFocus = document.activeElement;
  document.getElementById('modalClose').focus();
  document.body.style.overflow = 'hidden';
}

function closeModal() {
  overlay.classList.remove('open');
  if (lastFocus) lastFocus.focus();
  overlay.setAttribute('aria-hidden', 'true');
  document.body.style.overflow = '';
  clearTimer = setTimeout(() => { modalMedia.innerHTML = ''; modalBody.innerHTML = ''; }, 260);
}

function openShowreel() {
  clearTimeout(clearTimer);
  const modal = document.getElementById('modal');
  modal.classList.remove('modal--poster');
  modalMedia.innerHTML = `
    <iframe
      src="https://player.vimeo.com/video/902276602?autoplay=1&color=e9c58a&title=0&byline=0&portrait=0&dnt=1"
      allow="autoplay; fullscreen; picture-in-picture"
      allowfullscreen>
    </iframe>`;
  modalBody.innerHTML = `
    <h2 class="modal-title" id="modalTitle">Showreel</h2>
    <p class="modal-role">Lead VFX Artist</p>
  `;
  overlay.setAttribute('aria-hidden', 'false');
  overlay.classList.add('open');
  lastFocus = document.activeElement;
  document.getElementById('modalClose').focus();
  document.body.style.overflow = 'hidden';
}

function initModal() {
  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('showreelBtn').addEventListener('click', openShowreel);
  overlay.addEventListener('click', e => { if (e.target === overlay) closeModal(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && overlay.classList.contains('open')) closeModal();
  });
}


/* ═══════════════════════════════════════
   NAV
═══════════════════════════════════════ */
function initNav() {
  const nav = document.getElementById('nav');
  window.addEventListener('scroll', () => {
    nav.classList.toggle('scrolled', window.scrollY > 40);
  }, { passive: true });

  const toggle = document.getElementById('navToggle');
  const menu   = document.getElementById('navMenu');
  toggle.addEventListener('click', () => menu.classList.toggle('open'));
  menu.querySelectorAll('.nav-link').forEach(link => {
    link.addEventListener('click', () => menu.classList.remove('open'));
  });
}


/* ═══════════════════════════════════════
   PHOTOGRAPHY
═══════════════════════════════════════ */
function renderPhotos() {
  const grid    = document.getElementById('photoGrid');
  const section = document.getElementById('photography');
  if (!grid || typeof PHOTOS === 'undefined' || PHOTOS.length === 0) {
    if (section) section.style.display = 'none';
    return;
  }

  PHOTOS.forEach((photo, i) => {
    const item = document.createElement('div');
    item.className = 'photo-item';

    const img = document.createElement('img');
    img.className    = 'photo-item-thumb';
    img.src          = photo.src;
    img.alt          = photo.caption || '';
    img.loading      = 'lazy';
    img.draggable    = false;
    img.onerror      = () => { item.style.display = 'none'; };
    item.appendChild(img);

    if (photo.caption) {
      const cap = document.createElement('span');
      cap.className   = 'photo-caption';
      cap.textContent = photo.caption;
      item.appendChild(cap);
    }

    makeOpenable(item, () => openPhotoLightbox(i));
    item.setAttribute('aria-label', photo.caption || `Open photo ${i + 1} of ${PHOTOS.length}`);
    grid.appendChild(item);
  });
}

let _lbIndex = 0;

function openPhotoLightbox(index) {
  _lbIndex = index;
  _updateLightboxPhoto(index);
  document.getElementById('photoLightbox').classList.add('open');
  lastFocus = document.activeElement;
  document.getElementById('photoLightboxClose').focus();
  document.body.style.overflow = 'hidden';
}

function _updateLightboxPhoto(index) {
  _lbIndex = index;
  const p   = PHOTOS[index];
  const img = document.getElementById('photoLightboxImg');
  const cap = document.getElementById('photoLightboxCaption');
  img.src = p.src;
  img.alt = p.caption || '';
  cap.textContent  = p.caption || '';
  cap.style.display = p.caption ? '' : 'none';
}

function closePhotoLightbox() {
  document.getElementById('photoLightbox').classList.remove('open');
  if (lastFocus) lastFocus.focus();
  document.body.style.overflow = '';
}

function initPhotoLightbox() {
  const lb = document.getElementById('photoLightbox');
  if (!lb) return;

  document.getElementById('photoLightboxClose').addEventListener('click', closePhotoLightbox);

  document.getElementById('photoLightboxPrev').addEventListener('click', () => {
    _updateLightboxPhoto((_lbIndex - 1 + PHOTOS.length) % PHOTOS.length);
  });

  document.getElementById('photoLightboxNext').addEventListener('click', () => {
    _updateLightboxPhoto((_lbIndex + 1) % PHOTOS.length);
  });

  lb.addEventListener('click', e => { if (e.target === lb) closePhotoLightbox(); });

  document.addEventListener('keydown', e => {
    if (!lb.classList.contains('open')) return;
    if (e.key === 'Escape')     closePhotoLightbox();
    if (e.key === 'ArrowLeft')  _updateLightboxPhoto((_lbIndex - 1 + PHOTOS.length) % PHOTOS.length);
    if (e.key === 'ArrowRight') _updateLightboxPhoto((_lbIndex + 1) % PHOTOS.length);
  });
}


/* ═══════════════════════════════════════
   PHOTOS — one row, "Show all" opens the rest
═══════════════════════════════════════ */
function initPhotoToggle() {
  const btn = document.getElementById('showAllPhotosBtn');
  btn.textContent = `Show all ${PHOTOS.length} photos`;
  btn.addEventListener('click', () => {
    document.getElementById('photoGrid').classList.remove('collapsed');
    btn.remove();
  });
}


/* ═══════════════════════════════════════
   CONTACT FORM
═══════════════════════════════════════ */
function initContactForm() {
  const form = document.getElementById('contactForm');
  const status = document.getElementById('formStatus');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    status.textContent = 'Sending...';
    status.className = 'form-status';

    try {
      const res = await fetch(form.action, {
        method: 'POST',
        body: new FormData(form),
        headers: { 'Accept': 'application/json' },
      });

      if (res.ok) {
        form.reset();
        status.textContent = 'Thanks — message sent!';
        status.className = 'form-status success';
      } else {
        status.textContent = 'Something went wrong. Please try again.';
        status.className = 'form-status error';
      }
    } catch {
      status.textContent = 'Something went wrong. Please try again.';
      status.className = 'form-status error';
    }
  });
}


/* ═══════════════════════════════════════
   INIT
═══════════════════════════════════════ */
initHeroReel();
renderProjects();
renderCredits();
initCredits();
initModal();
initNav();
renderPhotos();
initPhotoToggle();
initPhotoLightbox();
initContactForm();
