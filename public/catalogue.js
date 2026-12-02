(() => {
  const featuredSlugs = [
    'flower-ring', 'wave-pendant', 'moon-flower-candle',
    'double-wave-ring', 'flower-pendant', 'x-ring'
  ];
  const currencies = {international: 'EUR', russia: 'RUB'};
  const grid = document.getElementById('grid');
  const recent = document.querySelector('.recent-pieces[data-product-slug]');
  let catalogue;
  function productsBySlug() {
    if (!catalogue) {
      catalogue = fetch('/catalogue/products.json').then(response => {
        if (!response.ok) throw new Error('Catalogue unavailable');
        return response.json();
      }).then(products => new Map(products.map(piece => [piece.slug, piece])))
        .catch(error => { catalogue = undefined; throw error; });
    }
    return catalogue;
  }

  function formatPrice(price, currency) {
    return new Intl.NumberFormat(document.documentElement.lang, {
      style: 'currency', currency, currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 0, maximumFractionDigits: 2
    }).format(price);
  }
  window.monfloerCatalogue = {productsBySlug, formatPrice, priceGroup, currencies};

  function priceGroup(piece, field) {
    const previous = field === 'previous';
    const group = document.createElement(previous ? 'del' : 'span');
    group.className = previous ? 'price-previous' : 'price-current';
    group.dir = 'ltr';
    for (const [market, currency] of Object.entries(currencies)) {
      const offer = piece.markets[market];
      if (!offer || (!piece.soldOut && offer.stock === 'Sold out')) continue;
      const amount = Number(offer[field]);
      if (!Number.isFinite(amount) || amount <= 0) continue;
      const value = document.createElement('bdi');
      value.className = 'amount';
      value.textContent = formatPrice(amount, currency);
      if (group.childNodes.length) group.append(' / ');
      group.append(value);
    }
    return group;
  }

  function makeCard(piece, showPrices) {
    const link = document.createElement('a');
    link.className = 'piece';
    link.href = piece.url;
    localLink(link);
    link.innerHTML = '<div class="piece-img"><img loading="lazy" decoding="async" alt=""></div><div class="piece-text"><h3></h3></div><span class="material"></span>';
    link.querySelector('img').src = piece.images[0];
    link.querySelector('h3').textContent = window.monfloerText(piece.name);
    link.querySelector('.material').textContent = window.monfloerText(piece.material);
    if (!showPrices) return link;
    const current = priceGroup(piece, 'price');
    if (!current.childNodes.length) return link;
    const prices = document.createElement('span');
    prices.className = 'piece-price';
    prices.append(current);
    const previous = priceGroup(piece, 'previous');
    if (previous.childNodes.length) prices.append(document.createElement('br'), previous);
    link.querySelector('.piece-text').append(prices);
    return link;
  }

  function loadFeatured() {
    const section = grid.closest('section');
    const controls = section.querySelector('[data-featured-filters]');
    const summary = controls.querySelector('output');
    const catalogueLink = section.querySelector('[data-filtered-catalogue]');
    let pieces;
    let featured;
    const render = bindPieceFilters(controls, (type, available) => {
      const target = new URL('/catalogue/', location.origin);
      setPieceFilterParams(target, type, available);
      catalogueLink.href = target.pathname + target.search;
      localLink(catalogueLink);
      if (!pieces) return;

      const matches = pieces.filter(piece =>
        (type === 'all' || piece.type === type) && (!available || !piece.soldOut));
      const preview = type === 'all' && !available ? featured : matches.slice(0, featuredSlugs.length);
      grid.replaceChildren(...preview.map(piece => makeCard(piece, true)));
      const locale = document.documentElement.lang;
      summary.value = window.monfloerFormat('Showing {shown} of {total}', {
        shown: preview.length.toLocaleString(locale), total: matches.length.toLocaleString(locale)
      });
    });

    async function load() {
      grid.setAttribute('aria-busy', 'true');
      try {
        const bySlug = await productsBySlug();
        pieces = Array.from(bySlug.values());
        featured = featuredSlugs.map(slug => bySlug.get(slug)).filter(Boolean);
        render();
      } catch {
        const retry = document.createElement('button');
        retry.type = 'button';
        retry.className = 'outline';
        retry.textContent = window.monfloerText('Try again');
        retry.addEventListener('click', () => { retry.disabled = true; load(); });
        summary.value = window.monfloerText('The catalogue could not be loaded.');
        grid.replaceChildren(retry);
      } finally {
        grid.setAttribute('aria-busy', 'false');
      }
    }
    load();
  }
  function enableRecentlyViewed(section) {
    const prefix = 'monfloer-viewed:';
    const currentKey = prefix + section.dataset.productSlug;
    const row = section.querySelector('.recent-grid');

    function previousVisits() {
      const visits = [];
      try {
        for (let i = 0; i < localStorage.length; i++) {
          const key = localStorage.key(i);
          if (!key?.startsWith(prefix) || key === currentKey) continue;
          const time = Number(localStorage.getItem(key));
          if (time > 0) visits.push({slug: key.slice(prefix.length), time});
        }
      } catch { /* History is optional when storage is disabled. */ }
      return visits.sort((a, b) => b.time - a.time);
    }

    async function render() {
      if (!previousVisits().length) { section.hidden = true; return; }
      try {
        const bySlug = await productsBySlug();
        const pieces = previousVisits().map(visit => bySlug.get(visit.slug)).filter(Boolean).slice(0, 4);
        row.replaceChildren(...pieces.map(piece => makeCard(piece, false)));
        section.hidden = !pieces.length;
      } catch { section.hidden = true; }
    }

    function visit() {
      try { localStorage.setItem(currentKey, String(Date.now())); } catch { /* Storage is optional. */ }
      render();
    }
    visit();
    window.addEventListener('pageshow', event => { if (event.persisted) visit(); });
    window.addEventListener('storage', event => { if (!event.key || event.key.startsWith(prefix)) render(); });
  }
  if (grid) loadFeatured();
  if (recent) enableRecentlyViewed(recent);
})();
