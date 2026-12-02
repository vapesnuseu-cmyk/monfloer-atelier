(() => {
  const trigger = document.querySelector('.header-cart');
  const {productsBySlug, formatPrice, currencies} = window.monfloerCatalogue;
  const storageKey = 'monfloer-cart-v1';
  const marketNames = {international: 'International', russia: 'Russia'};
  const t = key => window.monfloerText(key);
  const number = value => value.toLocaleString(document.documentElement.lang);
  let products;
  let items = [];
  let memoryOnly = false;
  let returnTo = trigger;

  const dialog = document.createElement('dialog');
  dialog.id = 'shopping-cart';
  dialog.className = 'cart-drawer';
  dialog.setAttribute('aria-labelledby', 'cart-title');
  dialog.innerHTML = `
    <div class="cart-head"><h2 id="cart-title">Shopping cart</h2><button class="cart-close" type="button" aria-label="Close cart" autofocus>×</button></div>
    <div class="cart-body"></div>
    <div class="cart-foot" hidden>
      <div class="cart-subtotals"></div>
      <p class="cart-instructions">Send your list to the studio to confirm availability, payment and delivery.</p>
      <div class="cart-actions">
        <button type="button" class="primary" data-copy-order>Copy order</button>
        <a href="https://t.me/monfloer" target="_blank" rel="noopener">Telegram</a>
        <a href="https://www.instagram.com/monfloerr/" target="_blank" rel="noopener">Instagram</a>
        <a href="https://vk.com/monfloer" target="_blank" rel="noopener">VK</a>
      </div>
      <p class="cart-status" role="status"></p>
      <label class="cart-copy-fallback" hidden>Copy the list below.<textarea readonly></textarea></label>
    </div>`;
  document.body.append(dialog);
  const body = dialog.querySelector('.cart-body');
  const foot = dialog.querySelector('.cart-foot');
  const status = dialog.querySelector('.cart-status');
  const fallback = dialog.querySelector('.cart-copy-fallback');
  const closeButton = dialog.querySelector('.cart-close');

  function limitFor(offer) {
    if (!offer || !(Number(offer.price) > 0) || offer.stock === 'Sold out') return 0;
    const stock = /^(\d+) in stock$/i.exec(offer.stock);
    return stock ? Number(stock[1]) : Number.MAX_SAFE_INTEGER;
  }

  function readCart() {
    let rows = items;
    if (!memoryOnly) {
      try { rows = JSON.parse(localStorage.getItem(storageKey) || '[]'); }
      catch (error) {
        if (error instanceof SyntaxError) rows = [];
        else memoryOnly = true;
      }
    }
    if (!Array.isArray(rows)) return [];
    return rows.flatMap(row => {
      if (!row || typeof row.slug !== 'string' || !Object.hasOwn(currencies, row.market) ||
          !Number.isSafeInteger(row.quantity) || row.quantity <= 0) return [];
      const max = products ? limitFor(products.get(row.slug)?.markets[row.market]) : row.quantity;
      return max ? [{slug: row.slug, market: row.market, quantity: Math.min(max, row.quantity)}] : [];
    });
  }

  function element(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function control(label, symbol, action) {
    const button = element('button', null, symbol);
    button.type = 'button';
    button.dataset.action = action;
    button.setAttribute('aria-label', label);
    return button;
  }

  function lineItem(row) {
    const piece = products.get(row.slug);
    const offer = piece.markets[row.market];
    const name = t(piece.name);
    const market = t(marketNames[row.market]);
    const group = element('article', 'cart-line');
    group.dataset.slug = row.slug;
    group.dataset.market = row.market;
    const image = element('img');
    image.src = piece.images[0];
    image.alt = '';
    const copy = element('div', 'cart-line-copy');
    const link = element('a', null, name);
    link.href = piece.url;
    localLink(link);
    copy.append(link, element('p', 'cart-line-market', market));
    const total = element('bdi', 'cart-line-total', formatPrice(row.quantity * Number(offer.price), currencies[row.market]));
    const quantity = element('div', 'cart-quantity');
    quantity.setAttribute('role', 'group');
    quantity.setAttribute('aria-label', [t('Quantity'), name, market].join(' · '));
    const less = control(t('Decrease quantity'), '−', 'less');
    const more = control(t('Increase quantity'), '+', 'more');
    less.disabled = row.quantity <= 1;
    more.disabled = row.quantity >= limitFor(offer);
    quantity.append(less, element('output', null, number(row.quantity)), more);
    const remove = control([t('Remove'), name, market].join(' · '), t('Remove'), 'remove');
    remove.className = 'cart-remove';
    group.append(image, copy, total, quantity, remove);
    return group;
  }

  function totals() {
    const sums = new Map();
    for (const {slug, market, quantity} of items) {
      const amount = Number(products.get(slug).markets[market].price) * quantity;
      sums.set(market, (sums.get(market) || 0) + amount);
    }
    return sums;
  }

  function render() {
    const previous = document.activeElement;
    const previousLine = previous?.closest('.cart-line');
    const focusIndex = previousLine ? [...body.children].indexOf(previousLine) : -1;
    body.replaceChildren();
    status.textContent = '';
    fallback.hidden = true;
    foot.hidden = !items.length;
    if (!items.length) {
      const empty = element('div', 'cart-empty');
      const link = element('a', 'outline', t('Explore the catalogue'));
      link.href = '/catalogue/';
      localLink(link);
      empty.append(element('p', null, t('Cart is empty.')), link);
      body.append(empty);
      if (previousLine) link.focus({preventScroll:true});
      return;
    }
    const lines = items.map(lineItem);
    body.append(...lines);
    const subtotalRows = [];
    for (const [market, sum] of totals()) {
      const line = element('div', 'cart-subtotal');
      line.append(element('span', null, t('Subtotal') + ' · ' + t(marketNames[market])),
        element('strong', null, formatPrice(sum, currencies[market])));
      subtotalRows.push(line);
    }
    foot.querySelector('.cart-subtotals').replaceChildren(...subtotalRows);
    if (previousLine && previous.dataset.action) {
      const line = lines.find(node => node.dataset.slug === previousLine.dataset.slug && node.dataset.market === previousLine.dataset.market)
        || lines[Math.min(focusIndex, lines.length - 1)];
      const button = line.querySelector('[data-action="' + previous.dataset.action + '"]:enabled') || line.querySelector('button:enabled');
      button?.focus({preventScroll:true});
    }
  }

  function sync() {
    items = readCart();
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    trigger.querySelector('.cart-count').textContent = count > 99 ? number(99) + '+' : number(count);
    trigger.setAttribute('aria-label', t('Shopping cart') + ' · ' + number(count));
    if (dialog.open && (products || !items.length)) render();
  }

  async function loadContents() {
    body.setAttribute('aria-busy', 'true');
    try {
      products = await productsBySlug();
      sync();
    } catch {
      foot.hidden = true;
      const error = element('div', 'cart-empty');
      const retry = element('button', 'outline', t('Try again'));
      retry.type = 'button';
      retry.addEventListener('click', loadContents);
      error.append(element('p', null, t('The catalogue could not be loaded.')), retry);
      body.replaceChildren(error);
    } finally { body.removeAttribute('aria-busy'); }
  }

  function open(source = trigger) {
    if (!dialog.open) {
      returnTo = source;
      dialog.showModal();
      document.body.classList.add('locked');
      closeButton.focus({preventScroll:true});
    }
    sync();
    if (items.length && !products) loadContents();
  }

  async function change(slug, market, action) {
    products = await productsBySlug();
    if (!Object.hasOwn(currencies, market)) return false;
    const max = limitFor(products.get(slug)?.markets[market]);
    if (!max) return false;
    function save() {
      const rows = readCart();
      const index = rows.findIndex(row => row.slug === slug && row.market === market);
      if (index < 0 && action === 'more') rows.push({slug, market, quantity:1});
      else if (index < 0) return false;
      else if (action === 'remove') rows.splice(index, 1);
      else rows[index].quantity = Math.min(max, Math.max(1, rows[index].quantity + (action === 'more' ? 1 : -1)));
      items = rows;
      if (!memoryOnly) {
        try { localStorage.setItem(storageKey, JSON.stringify(rows)); }
        catch { memoryOnly = true; }
      }
      sync();
      return true;
    }
    if (!navigator.locks) return save();
    try { return await navigator.locks.request(storageKey, save); }
    catch (error) {
      if (error.name === 'SecurityError') return save();
      throw error;
    }
  }

  body.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    const {slug, market} = button.closest('.cart-line').dataset;
    change(slug, market, button.dataset.action);
  });
  foot.querySelector('[data-copy-order]').addEventListener('click', async () => {
    const lines = [t('Your order') + ' · Monfloér'];
    for (const {slug, market, quantity} of items) {
      const piece = products.get(slug);
      const offer = piece.markets[market];
      lines.push(number(quantity) + ' × ' + t(piece.name) + ' (' + t(marketNames[market]) + ') — ' + formatPrice(Number(offer.price) * quantity, currencies[market]));
    }
    for (const [market, sum] of totals()) {
      lines.push(t('Subtotal') + ' · ' + t(marketNames[market]) + ' — ' + formatPrice(sum, currencies[market]));
    }
    const order = lines.join('\n');
    try {
      await navigator.clipboard.writeText(order);
      status.textContent = t('Order copied');
    } catch {
      fallback.hidden = false;
      const field = fallback.querySelector('textarea');
      field.value = order;
      field.focus();
      field.select();
    }
  });
  trigger.addEventListener('click', () => open());
  closeButton.addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    const rect = dialog.getBoundingClientRect();
    if (event.target === dialog && (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom)) dialog.close();
  });
  dialog.addEventListener('close', () => {
    document.body.classList.remove('locked');
    returnTo?.focus({preventScroll:true});
  });
  window.addEventListener('storage', event => { if (!event.key || event.key === storageKey) sync(); });
  window.addEventListener('pageshow', sync);
  window.addEventListener('monfloer-language-ready', sync);
  window.monfloerCart = {t, open, add: (slug, market) => change(slug, market, 'more')};
  sync();
  window.dispatchEvent(new Event('monfloer-cart-ready'));
})();
