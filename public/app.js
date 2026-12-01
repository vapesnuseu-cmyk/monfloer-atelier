const get = (selector, root = document) => root.querySelector(selector);
const study = get('#campaign-image');
const studies = [
  { file: 'campaign-fold', name: 'The Fold', alt: 'A folded loop of polished silver' },
  { file: 'campaign-bloom', name: 'The Bloom', alt: 'A three-petalled sculpture in polished silver' }
];
let studyIndex = 0;
function changeStudy(direction) {
  studyIndex = (studyIndex + direction + studies.length) % studies.length;
  const { file, name, alt } = studies[studyIndex];
  get('source', study).srcset = 'assets/' + file + '-mobile.webp';
  const shot = get('img', study);
  shot.src = 'assets/' + file + '.webp';
  shot.alt = alt;
  get('#current-study').textContent = String(studyIndex + 1).padStart(2, '0');
  get('#study-name').textContent = name;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    shot.animate([{ opacity: .65 }, { opacity: 1 }], { duration: 450 });
  }
}
get('.previous').addEventListener('click', () => changeStudy(-1));
get('.next').addEventListener('click', () => changeStudy(1));

const masthead = get('.masthead');
const campaign = get('.campaign');
function updateHeaderContrast() {
  const { top, bottom } = campaign.getBoundingClientRect();
  const headerCenter = masthead.offsetHeight / 2;
  masthead.classList.toggle('over-campaign', top <= headerCenter && bottom > headerCenter);
}
window.addEventListener('scroll', updateHeaderContrast, { passive: true });
window.addEventListener('resize', updateHeaderContrast);
window.addEventListener('pageshow', updateHeaderContrast);
updateHeaderContrast();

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
