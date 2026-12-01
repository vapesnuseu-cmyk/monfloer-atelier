const get = (selector, root = document) => root.querySelector(selector);
const study = get('#campaign-image');
const studies = [
  { file: 'campaign-ring-25', name: 'Ring No. 25', url: '/catalogue/ring-no-25/' },
  { file: 'campaign-flower-pendant', name: 'Flower Pendant', url: '/catalogue/flower-pendant/' }
];
let studyIndex = 0;
function changeStudy(direction) {
  studyIndex = (studyIndex + direction + studies.length) % studies.length;
  const { file, name, url } = studies[studyIndex];
  get('source', study).srcset = 'assets/' + file + '-mobile.webp';
  const shot = get('img', study);
  shot.src = 'assets/' + file + '.webp';
  const productName = window.monfloerText(name);
  shot.alt = productName;
  get('#current-study').textContent = String(studyIndex + 1).padStart(2, '0');
  const caption = get('#study-name');
  caption.textContent = productName;
  caption.href = url;
  localLink(caption);
  if (window.monfloerMotionEnabled ?? !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    shot.animate([{ opacity: .65 }, { opacity: 1 }], { duration: 450 });
  }
}
get('.previous').addEventListener('click', () => changeStudy(-1));
get('.next').addEventListener('click', () => changeStudy(1));

const masthead = get('.masthead');
const campaign = get('.campaign');
function fitOpeningCampaign() {
  const headerHeight = masthead.getBoundingClientRect().height;
  const zoom = masthead.currentCSSZoom || headerHeight / masthead.offsetHeight || 1;
  const viewport = window.visualViewport;
  const height = viewport && viewport.scale === 1 ? viewport.height : window.innerHeight;
  const available = Math.max(0, Math.ceil((height - headerHeight) / zoom));
  campaign.style.setProperty('--campaign-min-height', available + 'px');
  updateHeaderContrast();
}
function updateHeaderContrast() {
  const { bottom } = campaign.getBoundingClientRect();
  const headerCenter = masthead.getBoundingClientRect().height / 2;
  masthead.classList.toggle('over-stone', bottom <= headerCenter);
}
window.addEventListener('scroll', updateHeaderContrast, { passive: true });
window.addEventListener('resize', fitOpeningCampaign);
window.visualViewport?.addEventListener('resize', fitOpeningCampaign);
window.addEventListener('pageshow', fitOpeningCampaign);
if ('ResizeObserver' in window) new ResizeObserver(fitOpeningCampaign).observe(masthead);
fitOpeningCampaign();

const menu = get('#mobile-menu');
const menuSwitch = get('.menu-switch');
function setMenu(open) {
  menu.hidden = !open;
  menuSwitch.setAttribute('aria-expanded', String(open));
  menuSwitch.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menuSwitch.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) {
    setMenu(false);
    menuSwitch.focus();
  }
});
matchMedia('(min-width:701px)').addEventListener('change', event => {
  if (event.matches) setMenu(false);
});

const contact = get('#contact-dialog');
contact.setAttribute('aria-label', window.monfloerText('Contact the Monfloér studio'));
let returnFocus = null;
document.querySelectorAll('[data-contact]').forEach(button => button.addEventListener('click', () => {
  returnFocus = menu.contains(button) ? menuSwitch : button;
  contact.showModal();
  document.body.classList.add('locked');
}));
get('.close-x', contact).addEventListener('click', () => contact.close());
contact.addEventListener('click', event => {
  if (event.target !== contact) return;
  const rect = contact.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) contact.close();
});
contact.addEventListener('close', () => {
  document.body.classList.remove('locked');
  returnFocus?.focus({preventScroll: true});
});
