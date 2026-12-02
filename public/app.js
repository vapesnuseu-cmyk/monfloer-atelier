const get = (selector, root = document) => root.querySelector(selector);
const study = get('#campaign-image');
const studies = [
  { file: 'campaign-ring-25', category: 'Rings', name: 'Ring No. 25', url: '/catalogue/ring-no-25/' },
  { file: 'campaign-flower-pendant', category: 'Pendants', name: 'Flower Pendant', url: '/catalogue/flower-pendant/' },
  { file: 'campaign-candles', category: 'Candles', name: 'Full Moon & Moon Flower',
    alt: 'A hand wearing a silver ring holds two Monfloér soy-wax candles', url: '/catalogue/#candles' }
];
let studyIndex = 0;
function changeStudy(direction) {
  studyIndex = (studyIndex + direction + studies.length) % studies.length;
  const { file, name, url, category, alt = name } = studies[studyIndex];
  campaign.dataset.artwork = file;
  get('source', study).srcset = 'assets/' + file + '-mobile.webp';
  const shot = get('img', study);
  shot.src = 'assets/' + file + '.webp';
  shot.alt = window.monfloerText(alt);
  for (const message of document.querySelectorAll('.campaign-message')) {
    message.hidden = message.dataset.category !== category;
  }
  get('#current-study').textContent = String(studyIndex + 1).padStart(2, '0');
  get('#study-category').textContent = window.monfloerText(category);
  const caption = get('#study-name');
  caption.textContent = window.monfloerText(name);
  caption.href = url;
  localLink(caption);
}
get('.previous').addEventListener('click', () => changeStudy(-1));
get('.next').addEventListener('click', () => changeStudy(1));

const masthead = get('.masthead');
const campaign = get('.campaign');
const studyControls = get('.study-controls');
const mobileCampaign = matchMedia(get('source', study).media);
const shortLandscape = matchMedia('(min-width:520px) and (max-width:1024px) and (max-height:490px) and (orientation:landscape)');
function alignCampaignStone() {
  if (!mobileCampaign.matches && !shortLandscape.matches) return;
  const zoom = masthead.currentCSSZoom || masthead.getBoundingClientRect().height / masthead.offsetHeight || 1;
  const photo = study.getBoundingClientRect();
  const hero = campaign.getBoundingClientRect();
  const top = (photo.top - hero.top) / zoom;
  campaign.style.setProperty('--photo-edge', top + 'px');
  if (shortLandscape.matches && photo.width > 0) {
    // Continue the very same photo above and below its undistorted centre crop.
    const naturalHeight = photo.width * 9 / 16;
    const trimmed = Math.max(0, (naturalHeight - photo.height) / naturalHeight * 50);
    campaign.style.setProperty('--scene-trim', trimmed + '%');
    campaign.style.setProperty('--scene-foot', Math.max(0, campaign.clientHeight - top - photo.height / zoom) + 'px');
  }
}
function fitOpeningCampaign() {
  const headerHeight = masthead.getBoundingClientRect().height;
  const zoom = masthead.currentCSSZoom || headerHeight / masthead.offsetHeight || 1;
  const viewport = window.visualViewport;
  const height = viewport && viewport.scale === 1 ? viewport.height : window.innerHeight;
  const available = Math.max(0, Math.ceil((height - headerHeight) / zoom));
  campaign.style.setProperty('--campaign-min-height', available + 'px');
  campaign.style.setProperty('--caption-height', studyControls.offsetHeight + 'px');
  requestAnimationFrame(alignCampaignStone);
  updateHeaderContrast();
}
function updateHeaderContrast() {
  const { bottom } = campaign.getBoundingClientRect();
  const headerHeight = masthead.getBoundingClientRect().height;
  masthead.classList.toggle('over-stone', bottom < headerHeight);
  masthead.classList.toggle('crossing-campaign', bottom > 0 && bottom < headerHeight);
  masthead.classList.toggle('scrolling-campaign', window.scrollY > 8 && bottom >= headerHeight);
}
window.addEventListener('scroll', updateHeaderContrast, { passive: true });
window.addEventListener('resize', fitOpeningCampaign);
window.visualViewport?.addEventListener('resize', fitOpeningCampaign);
window.addEventListener('pageshow', fitOpeningCampaign);
if ('ResizeObserver' in window) {
  const observer = new ResizeObserver(fitOpeningCampaign);
  observer.observe(masthead);
  observer.observe(studyControls);
  observer.observe(get('.campaign-copy'));
  observer.observe(get('.campaign-visual'));
  const pictureObserver = new ResizeObserver(alignCampaignStone);
  pictureObserver.observe(study);
}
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
