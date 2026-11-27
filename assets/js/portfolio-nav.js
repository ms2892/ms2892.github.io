// Use the ground behind the fixed header and mark the current navigation destination.
const nav = document.querySelector('.nav');
const chapters = [...document.querySelectorAll('[data-section-chapter]')];
const links = [...document.querySelectorAll('.nav__links a[href^="#"]')];
const destinations = new Set(links.map(link => link.hash.slice(1)));
let queued = false;

function updateCurrentSection() {
  queued = false;
  const readingLine = window.innerHeight * 0.35;
  const navMidline = nav.clientHeight / 2;
  const sections = chapters.map(chapter => ({ chapter, top: chapter.getBoundingClientRect().top }));
  const underNav = sections.findLast(({ top }) => top <= navMidline)?.chapter;
  const current = sections.findLast(({ chapter, top }) => top <= readingLine && destinations.has(chapter.id))?.chapter;

  nav.classList.toggle('nav--on-paper', Boolean(underNav && !underNav.matches('.ground-inverse, #experience')));
  for (const link of links) {
    if (current && link.hash === '#' + current.id) {
      link.setAttribute('aria-current', 'location');
    } else {
      link.removeAttribute('aria-current');
    }
  }
}

function scheduleUpdate() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(updateCurrentSection);
}

window.addEventListener('scroll', scheduleUpdate, { passive: true });
window.addEventListener('resize', scheduleUpdate);
window.addEventListener('pageshow', scheduleUpdate);
updateCurrentSection();
nav.setAttribute('data-adaptive', '');

// The kit owns the menu state and Escape handling. Keep keyboard focus in its open sheet.
const menuToggle = nav?.querySelector('.nav__toggle');

if (menuToggle) {
  const menuOpen = () => menuToggle.getAttribute('aria-expanded') === 'true';
  const menuItems = () => [...nav.querySelectorAll('.nav__links a[href], .nav__actions a[href], .nav__expand')]
    .filter(item => item.tabIndex >= 0 && item.getClientRects().length);

  nav.addEventListener('click', event => {
    if (event.detail === 0 && event.target.closest?.('.nav__toggle') === menuToggle && menuOpen()) {
      menuItems()[0]?.focus();
    }
  });

  document.addEventListener('keydown', event => {
    if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || !menuOpen()) return;

    const items = [...menuItems(), menuToggle];
    const active = document.activeElement;
    const boundary = event.shiftKey ? items[0] : menuToggle;
    if (items.includes(active) && active !== boundary) return;

    event.preventDefault();
    (event.shiftKey ? menuToggle : items[0]).focus();
  });

  // Capture the destination before the kit closes the sheet. Let native anchor navigation scroll.
  nav.addEventListener('click', event => {
    if (!menuOpen() || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const link = event.target.closest?.('a[href^="#"]');
    if (!link?.hash) return;

    const section = document.getElementById(link.hash.slice(1));
    const headingId = section?.getAttribute('aria-labelledby');
    const destination = (headingId && document.getElementById(headingId)) || section;
    if (!destination) return;

    requestAnimationFrame(() => {
      if (event.defaultPrevented || menuOpen()) return;
      if (!destination.hasAttribute('tabindex')) destination.tabIndex = -1;
      destination.focus({ preventScroll: true });
    });
  }, { capture: true });
}

for (const trigger of document.querySelectorAll('[data-case-note]')) {
  const note = document.getElementById(trigger.dataset.caseNote);
  if (!(note instanceof HTMLDialogElement) || typeof note.showModal !== 'function') continue;
  trigger.hidden = false;
  trigger.addEventListener('click', () => note.showModal());
}

// The moment hides the decorative word spans. Give the paragraph readable text after it mounts.
const workStatement = document.querySelector('#work .mo-wh__text');
if (workStatement) {
  import('../moments/moments.js').then(({ ready }) => ready).then(() => {
    const statement = workStatement.getAttribute('aria-label');
    if (!statement) return;

    const readableText = document.createElement('span');
    readableText.className = 'sr-only';
    readableText.textContent = statement;
    workStatement.removeAttribute('aria-label');
    workStatement.append(readableText);
  }).catch(error => console.warn('The engineering text highlight could not load.', error));
}
