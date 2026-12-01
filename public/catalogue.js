(() => {
  const featuredSlugs = [
    'flower-ring', 'wave-pendant', 'moon-flower-candle',
    'double-wave-ring', 'flower-pendant', 'x-ring'
  ];
  const currencies = {international: 'EUR', russia: 'RUB'};
  const grid = document.getElementById('grid');
  if (!grid) return;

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

  function makeCard(piece) {
    const link = document.createElement('a');
    link.className = 'piece';
    link.href = piece.url;
    link.innerHTML = '<div class="piece-img"><img loading="lazy" decoding="async" alt=""></div><div class="piece-text"><h3></h3><span class="piece-price"></span></div><span class="material"></span>';
    link.querySelector('img').src = piece.images[0];
    link.querySelector('h3').textContent = window.monfloerText(piece.name);
    link.querySelector('.material').textContent = window.monfloerText(piece.material);
    const prices = link.querySelector('.piece-price');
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
      const response = await fetch('/catalogue/products.json');
      if (!response.ok) throw new Error('Catalogue unavailable');
      const products = await response.json();
      const bySlug = new Map(products.map(piece => [piece.slug, piece]));
      const selected = featuredSlugs.map(slug => bySlug.get(slug)).filter(Boolean);
      grid.replaceChildren(...selected.map(makeCard));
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
  loadFeatured();
})();
