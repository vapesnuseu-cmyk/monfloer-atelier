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

  function priceForMarket(market, currency) {
    if (!market?.price) return null;
    const price = Number(market.price);
    if (!Number.isFinite(price)) return null;
    const value = document.createElement('bdi');
    value.textContent = new Intl.NumberFormat(document.documentElement.lang, {
      style: 'currency', currency, currencyDisplay: 'narrowSymbol',
      minimumFractionDigits: 0, maximumFractionDigits: 2
    }).format(price);
    return value;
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
    const prices = document.createElement('span');
    prices.className = 'piece-price';
    link.querySelector('.piece-text').append(prices);
    for (const [market, currency] of Object.entries(currencies)) {
      const amount = priceForMarket(piece.markets[market], currency);
      if (!amount) continue;
      if (prices.childNodes.length) prices.append(' / ');
      prices.append(amount);
    }
    return link;
  }

  async function loadFeatured() {
    try {
      const bySlug = await productsBySlug();
      const selected = featuredSlugs.map(slug => bySlug.get(slug)).filter(Boolean);
      grid.replaceChildren(...selected.map(piece => makeCard(piece, true)));
    } catch {
      // The collection link is also available when preview data cannot be loaded.
      if (!grid.closest('section')?.querySelector('a[href^="/catalogue/"]')) {
        const link = document.createElement('a');
        link.className = 'text-link';
        link.href = '/catalogue/';
        link.textContent = window.monfloerText('The collection');
        grid.replaceChildren(link);
      }
    }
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
