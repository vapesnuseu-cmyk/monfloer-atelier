(() => {
  const trigger = document.querySelector('.header-cart');
  const {productsBySlug, formatPrice, currencies} = window.monfloerCatalogue;
  const storageKey = 'monfloer-cart-v2';
  const legacyKey = 'monfloer-cart-v1';
  const markets = Object.keys(currencies);
  const t = key => window.monfloerText(key);
  const number = value => value.toLocaleString(document.documentElement.lang);
  let products;
  let items = [];
  let orderCurrency = '';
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
      <fieldset class="cart-currency">
        <legend>Order currency</legend>
        <label><input type="radio" name="cart-currency" value="EUR"><span translate="no">EUR</span></label>
        <label><input type="radio" name="cart-currency" value="RUB"><span translate="no">RUB</span></label>
        <p class="cart-currency-hint" role="status" hidden></p>
      </fieldset>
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
  const currencyPicker = foot.querySelector('.cart-currency');
  const currencyHint = currencyPicker.querySelector('.cart-currency-hint');

  function limitFor(offer) {
    const price = Number(offer?.price);
    if (!Number.isFinite(price) || price <= 0 || offer.stock === 'Sold out') return 0;
    const stock = /^(\d+) in stock$/i.exec(offer.stock);
    return stock ? Number(stock[1]) : Number.MAX_SAFE_INTEGER;
  }

  function readCart() {
    let data = {items, currency: orderCurrency};
    if (!memoryOnly) {
      try { data = JSON.parse(localStorage.getItem(storageKey) ?? localStorage.getItem(legacyKey) ?? '[]'); }
      catch (error) {
        if (error instanceof SyntaxError) data = [];
        else memoryOnly = true;
      }
    }
    // Older carts stored one row per product and market. Keep the quantities
    // that the shopper added, with just one line for each design.
    const rows = Array.isArray(data) ? data : data?.items;
    const quantities = new Map();
    for (const row of Array.isArray(rows) ? rows : []) {
      if (typeof row?.slug !== 'string' || !Number.isSafeInteger(row.quantity) || row.quantity <= 0) continue;
      const max = products ? productLimit(products.get(row.slug)) : Number.MAX_SAFE_INTEGER;
      if (max) quantities.set(row.slug, Math.min(max, (quantities.get(row.slug) || 0) + row.quantity));
    }
    return {
      items: Array.from(quantities, ([slug, quantity]) => ({slug, quantity})),
      currency: Object.values(currencies).includes(data?.currency) ? data.currency : ''
    };
  }

  function productLimit(piece) {
    return Math.max(...markets.map(market => limitFor(piece?.markets[market])));
  }

  function availableMarkets(rows) {
    return markets.filter(market => rows.every(row => limitFor(products.get(row.slug)?.markets[market]) >= row.quantity));
  }

  function selectedMarket(available, currency) {
    if (available.length === 1) return available[0];
    return available.find(market => currencies[market] === currency);
  }

  function pricePair(allowed, amountFor) {
    const pair = element('span', 'cart-prices');
    pair.dir = 'ltr';
    for (const market of allowed) {
      if (pair.childNodes.length) pair.append(' / ');
      pair.append(element('bdi', null, formatPrice(amountFor(market), currencies[market])));
    }
    return pair;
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

  function lineItem(row, market) {
    const piece = products.get(row.slug);
    const name = t(piece.name);
    const group = element('article', 'cart-line');
    group.dataset.slug = row.slug;
    const image = element('img');
    image.src = piece.images[0];
    image.alt = '';
    const copy = element('div', 'cart-line-copy');
    const link = element('a', null, name);
    link.href = piece.url;
    localLink(link);
    copy.append(link);
    const total = element('div', 'cart-line-total');
    total.append(pricePair(market ? [market] : availableMarkets([row]), key => row.quantity * Number(piece.markets[key].price)));
    const quantity = element('div', 'cart-quantity');
    quantity.setAttribute('role', 'group');
    quantity.setAttribute('aria-label', [t('Quantity'), name].join(' · '));
    const less = control(t('Decrease quantity'), '−', 'less');
    const more = control(t('Increase quantity'), '+', 'more');
    less.disabled = row.quantity <= 1;
    more.disabled = row.quantity >= (market ? limitFor(piece.markets[market]) : productLimit(piece));
    quantity.append(less, element('output', null, number(row.quantity)), more);
    const remove = control([t('Remove'), name].join(' · '), t('Remove'), 'remove');
    remove.className = 'cart-remove';
    group.append(image, copy, total, quantity, remove);
    return group;
  }

  function subtotal(market) {
    return items.reduce((sum, row) => sum + Number(products.get(row.slug).markets[market].price) * row.quantity, 0);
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
    const available = availableMarkets(items);
    const market = selectedMarket(available, orderCurrency);
    for (const radio of currencyPicker.querySelectorAll('input')) {
      radio.disabled = !available.some(key => currencies[key] === radio.value);
      radio.checked = Boolean(market && currencies[market] === radio.value);
    }
    currencyHint.hidden = available.length > 0;
    currencyHint.textContent = available.length ? '' : t('Contact the studio for pricing in one currency.');
    const lines = items.map(row => lineItem(row, market));
    body.append(...lines);
    const total = element('div', 'cart-subtotal');
    total.hidden = !available.length;
    total.append(element('span', null, t('Subtotal')), pricePair(market ? [market] : available, subtotal));
    foot.querySelector('.cart-subtotals').replaceChildren(total);
    if (previousLine && previous.dataset.action) {
      const line = lines.find(node => node.dataset.slug === previousLine.dataset.slug)
        || lines[Math.min(focusIndex, lines.length - 1)];
      const button = line.querySelector('[data-action="' + previous.dataset.action + '"]:enabled') || line.querySelector('button:enabled');
      button?.focus({preventScroll:true});
    }
  }

  function sync() {
    const saved = readCart();
    items = saved.items;
    orderCurrency = saved.currency;
    const count = items.reduce((sum, item) => sum + item.quantity, 0);
    trigger.querySelector('.cart-count').textContent = count > 99 ? number(99) + '+' : number(count);
    trigger.setAttribute('aria-label', t('Shopping cart') + ' · ' + number(count));
    if (dialog.open) {
      if (products || !items.length) render();
      else if (!body.hasAttribute('aria-busy')) loadContents();
    }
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
  }

  async function updateCart(edit) {
    function save() {
      const saved = readCart();
      if (!edit(saved)) { sync(); return false; }
      items = saved.items;
      if (!items.length) saved.currency = '';
      orderCurrency = saved.currency;
      if (!memoryOnly) {
        try { localStorage.setItem(storageKey, JSON.stringify(saved)); }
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

  async function change(slug, action) {
    products = await productsBySlug();
    const piece = products.get(slug);
    if (!productLimit(piece)) return false;
    return updateCart(saved => {
      const rows = saved.items;
      const index = rows.findIndex(row => row.slug === slug);
      if (index < 0) {
        if (action !== 'add') return false;
        rows.push({slug, quantity:1});
      } else if (action === 'remove') {
        rows.splice(index, 1);
      } else {
        const market = selectedMarket(availableMarkets(rows), saved.currency);
        const max = market ? limitFor(piece.markets[market]) : productLimit(piece);
        rows[index].quantity = Math.min(max, Math.max(1, rows[index].quantity + (action === 'less' ? -1 : 1)));
      }
      return true;
    });
  }

  currencyPicker.addEventListener('change', event => {
    const currency = event.target.value;
    updateCart(saved => {
      if (!availableMarkets(saved.items).some(key => currencies[key] === currency)) return false;
      saved.currency = currency;
      return true;
    });
  });
  body.addEventListener('click', event => {
    const button = event.target.closest('button[data-action]');
    if (!button) return;
    change(button.closest('.cart-line').dataset.slug, button.dataset.action);
  });
  foot.querySelector('[data-copy-order]').addEventListener('click', async () => {
    const available = availableMarkets(items);
    const market = selectedMarket(available, currencyPicker.querySelector('input:checked')?.value || orderCurrency);
    if (available.length && !market) {
      currencyHint.textContent = t('Choose a currency for your order.');
      currencyHint.hidden = false;
      currencyPicker.querySelector('input:enabled')?.focus();
      return;
    }
    const lines = [t('Your order') + ' · Monfloér'];
    if (market) lines.push(t('Order currency') + ' · ' + currencies[market]);
    for (const {slug, quantity} of items) {
      const piece = products.get(slug);
      let line = number(quantity) + ' × ' + t(piece.name);
      if (market) line += ' — ' + formatPrice(Number(piece.markets[market].price) * quantity, currencies[market]);
      lines.push(line);
    }
    if (market) lines.push(t('Subtotal') + ' — ' + formatPrice(subtotal(market), currencies[market]));
    else lines.push(t('Contact the studio for pricing in one currency.'));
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
  window.addEventListener('storage', event => { if (!event.key || event.key === storageKey || event.key === legacyKey) sync(); });
  window.addEventListener('pageshow', sync);
  window.addEventListener('monfloer-language-ready', sync);
  window.monfloerCart = {t, open, add: slug => change(slug, 'add')};
  sync();
  window.dispatchEvent(new Event('monfloer-cart-ready'));
})();
