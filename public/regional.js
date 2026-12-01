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

function enableCatalogueFilters(controls) {
  const buttons = Array.from(controls.querySelectorAll('[data-piece-filter]'));
  const hideSoldOut = controls.querySelector('#hide-sold-out');
  const count = controls.querySelector('.filter-count');
  const sections = Array.from(document.querySelectorAll('.regional-section'), section => ({
    section, cards: Array.from(section.querySelectorAll('[data-piece-type]'))
  }));
  let type = 'all';

  function apply() {
    let matches = 0;
    for (const {section, cards} of sections) {
      let sectionMatches = 0;
      for (const card of cards) {
        const selected = type === 'all' || card.dataset.pieceType === type;
        card.hidden = !selected || (hideSoldOut.checked && card.dataset.soldOut === 'true');
        if (!card.hidden) sectionMatches++;
      }
      section.hidden = sectionMatches === 0;
      matches += sectionMatches;
    }
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.pieceFilter === type));
    }
    count.value = matches.toLocaleString(document.documentElement.lang);
  }

  function restore() {
    const url = new URL(location.href);
    const requested = url.hash === '#candles' ? 'candles' : url.searchParams.get('type');
    type = buttons.some(button => button.dataset.pieceFilter === requested) ? requested : 'all';
    hideSoldOut.checked = url.searchParams.get('available') === '1';
    apply();
  }

  function update() {
    const url = new URL(location.href);
    if (type === 'all') url.searchParams.delete('type');
    else url.searchParams.set('type', type);
    if (hideSoldOut.checked) url.searchParams.set('available', '1');
    else url.searchParams.delete('available');
    url.hash = '';
    history.replaceState(history.state, '', url);
    apply();
  }

  for (const button of buttons) {
    button.addEventListener('click', () => {
      type = button.dataset.pieceFilter;
      update();
    });
  }
  hideSoldOut.addEventListener('change', update);
  window.addEventListener('hashchange', restore);
  window.addEventListener('pageshow', restore);
  restore();
  controls.hidden = false;
}

const catalogueFilters = document.querySelector('.catalogue-filters');
if (catalogueFilters) enableCatalogueFilters(catalogueFilters);
