document.querySelectorAll('[data-photo]').forEach(button => button.addEventListener('click', () => {
  const viewer = document.querySelector('.photo-strip');
  const direction = document.documentElement.dir === 'rtl' ? -1 : 1;
  viewer.scrollBy({left: Number(button.dataset.photo) * direction * viewer.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
}));

function setPieceFilterParams(url, type, available) {
  if (type === 'all') url.searchParams.delete('type');
  else url.searchParams.set('type', type);
  if (available) url.searchParams.set('available', '1');
  else url.searchParams.delete('available');
}

function bindPieceFilters(controls, show) {
  const buttons = Array.from(controls.querySelectorAll('[data-piece-filter]'));
  const hideSoldOut = controls.querySelector('#hide-sold-out');
  const featured = controls.hasAttribute('data-featured-filters');
  let type = 'all';

  function apply() {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(button.dataset.pieceFilter === type));
    }
    show(type, hideSoldOut.checked);
  }

  function restore() {
    const url = new URL(location.href);
    const requested = !featured && url.hash === '#candles' ? 'candles' : url.searchParams.get('type');
    type = buttons.some(button => button.dataset.pieceFilter === requested) ? requested : 'all';
    hideSoldOut.checked = url.searchParams.get('available') === '1';
    apply();
  }

  function update() {
    const url = new URL(location.href);
    setPieceFilterParams(url, type, hideSoldOut.checked);
    url.hash = featured ? 'collection' : '';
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
  window.addEventListener('popstate', restore);
  window.addEventListener('pageshow', restore);
  window.addEventListener('monfloer-language-ready', apply);
  restore();
  controls.hidden = false;
  return apply;
}

const catalogueFilters = document.querySelector('main > .catalogue-filters');
if (catalogueFilters) {
  const count = catalogueFilters.querySelector('.filter-count');
  const sections = Array.from(document.querySelectorAll('.regional-section'), section => ({
    section, cards: Array.from(section.querySelectorAll('[data-piece-type]'))
  }));
  bindPieceFilters(catalogueFilters, (type, available) => {
    let matches = 0;
    for (const {section, cards} of sections) {
      let sectionMatches = 0;
      for (const card of cards) {
        card.hidden = (type !== 'all' && card.dataset.pieceType !== type) ||
          (available && card.dataset.soldOut === 'true');
        if (!card.hidden) sectionMatches++;
      }
      section.hidden = sectionMatches === 0;
      matches += sectionMatches;
    }
    count.value = matches.toLocaleString(document.documentElement.lang);
  });
  if ('ResizeObserver' in window) {
    new ResizeObserver(() => {
      document.documentElement.style.setProperty('--catalogue-filter-height', catalogueFilters.offsetHeight + 'px');
    }).observe(catalogueFilters);
  }
}
