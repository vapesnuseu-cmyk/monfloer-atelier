const navigation = document.querySelector('#mobile-menu');
const menuButton = document.querySelector('.menu-switch');
function setNavigation(open) {
  navigation.hidden = !open;
  menuButton.setAttribute('aria-expanded', String(open));
  menuButton.setAttribute('aria-label', window.monfloerText(open ? 'Close menu' : 'Open menu'));
}
menuButton.addEventListener('click', () => setNavigation(navigation.hidden));
navigation.addEventListener('click', () => setNavigation(false));
document.addEventListener('keydown', event => { if (event.key === 'Escape' && !navigation.hidden) {setNavigation(false);menuButton.focus();} });
document.querySelectorAll('[data-photo]').forEach(button => button.addEventListener('click', () => {
  const viewer = document.querySelector('.photo-strip');
  const direction = document.documentElement.dir === 'rtl' ? -1 : 1;
  viewer.scrollBy({left: Number(button.dataset.photo) * direction * viewer.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
}));
