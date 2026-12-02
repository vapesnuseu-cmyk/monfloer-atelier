(() => {
  const language = document.documentElement.lang || 'en';
  const siteTerms = {
    order: 'Send the name of the piece in a direct message. The studio will confirm availability, payment and delivery.',
    international: 'Worldwide delivery is available. Postage depends on the postal service. In-stock pieces usually dispatch in about one week, plus delivery time. Allow two to four months for individual orders, plus delivery.',
    russia: 'Delivery across Russia is available through Russian Post, 5Post, CDEK and Boxberry. Postage depends on the carrier. Pickup in Obninsk or Moscow is available on request. Candles are made within one to two weeks after ordering. The maker occasionally accepts a limited number of custom jewellery orders, which take one to three months.',
    material: 'From a silver ring to a jar of scented soy wax, every Monfloér piece begins at the workbench. The studio works in small batches, giving each curve and finish its own attention.'
  };
  const labels = {
    delivery: 'Where do you ship?',
    order: 'How do I order a piece?',
    custom: 'Can I request a custom piece?',
    candles: 'Where can I find the candles?'
  };
  function element(tag, name, text) {
    const node = document.createElement(tag);
    if (name) node.className = name;
    if (text) node.textContent = text;
    return node;
  }
  async function loadJson(url) {
    const response = await fetch(url);
    if (!response.ok) throw new Error('Data unavailable');
    return response.json();
  }
  function matchLauncherSurface(trigger) {
    const stone = [...document.querySelectorAll('.campaign, footer')];
    if (!stone.length) return;
    let frame = 0;
    function update() {
      frame = 0;
      const box = trigger.getBoundingClientRect();
      const overStone = box.width > 0 && stone.some(surface => {
        const area = surface.getBoundingClientRect();
        return box.top >= area.top && box.bottom <= area.bottom &&
          box.left >= area.left && box.right <= area.right;
      });
      trigger.toggleAttribute('data-over-stone', overStone);
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    window.addEventListener('pageshow', schedule);
    window.visualViewport?.addEventListener('resize', schedule);
    window.visualViewport?.addEventListener('scroll', schedule, {passive: true});
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(schedule);
      for (const element of [trigger, document.body, ...stone]) observer.observe(element);
    }
    update();
  }
  function clean(text) {
    let value = text.toLowerCase().normalize('NFKC');
    // Greek searches are commonly typed without tonos or with a final sigma.
    if (language === 'el') value = value.normalize('NFD').replace(/\u0301/g, '').normalize('NFC').replace(/ς/g, 'σ');
    return value.replace(/[’‘]/g, "'")
      .replace(/[^\p{L}\p{M}\p{N}]+/gu, ' ').trim();
  }
  // Word and character TF-IDF features allow short questions, inflections and
  // scripts without spaces to share the same small, fully local retrieval model.
  function features(text) {
    const terms = new Map();
    for (const word of clean(text).split(/\s+/u).filter(Boolean)) {
      terms.set('w:' + word, 2.5);
      const chars = Array.from(word);
      for (let i = 0; i + 1 < chars.length; i++) {
        const gram = chars.slice(i, i + 3).join('');
        terms.set('c:' + gram, (terms.get('c:' + gram) || 0) + .36);
      }
    }
    return terms;
  }
  function train(examples) {
    const docs = Object.entries(examples).flatMap(([intent, list]) => list.map(text => ({intent, terms: features(text)})));
    const counts = new Map();
    for (const {terms} of docs) for (const key of terms.keys()) counts.set(key, (counts.get(key) || 0) + 1);
    function normalized(terms) {
      let norm = 0;
      for (const [key, tf] of terms) {
        const value = tf * (1 + Math.log((docs.length + 1) / ((counts.get(key) || 0) + 1)));
        terms.set(key, value);
        norm += value * value;
      }
      norm = Math.sqrt(norm) || 1;
      for (const [key, value] of terms) terms.set(key, value / norm);
      return terms;
    }
    docs.forEach(doc => normalized(doc.terms));
    return query => {
      const terms = normalized(features(query));
      let best = .24;
      let intent = null;
      for (const doc of docs) {
        let score = 0;
        for (const [key, value] of doc.terms) score += (terms.get(key) || 0) * value;
        if (score > best) { best = score; intent = doc.intent; }
      }
      return intent;
    };
  }
  async function start() {
    if (document.getElementById('studio-guide')) return;
    const [ui, phrases] = await Promise.all([
      loadJson('/assistant-locales/' + language + '.json'),
      language === 'en' ? {} : loadJson('/locales/' + language + '.json')
    ]);
    const t = key => phrases[key] || window.monfloerText?.(key) || key;
    const examples = Object.fromEntries(Object.entries(ui.examples).map(([intent, list]) => [intent, [...list]]));
    for (const [intent, label] of Object.entries(labels)) examples[intent].push(t(label));
    examples.product.push(ui.lookup);
    const classify = train(examples);
    let productsRequest = null;
    function catalogue() {
      if (!productsRequest) productsRequest = loadJson('/catalogue/products.json').catch(error => {
        productsRequest = null;
        throw error;
      });
      return productsRequest;
    }
    const root = element('aside');
    root.id = 'studio-guide';
    root.setAttribute('translate', 'no');
    root.setAttribute('aria-label', ui.title);
    const trigger = element('button', 'sg-trigger');
    trigger.type = 'button';
    trigger.title = ui.title;
    trigger.setAttribute('aria-label', ui.title);
    trigger.setAttribute('aria-expanded', 'false');
    trigger.setAttribute('aria-controls', 'studio-guide-panel');
    trigger.setAttribute('aria-haspopup', 'dialog');
    const symbol = element('i', 'sg-icon');
    symbol.setAttribute('aria-hidden', 'true');
    trigger.append(symbol, element('span', null, ui.title));
    const panel = element('section', 'sg-panel');
    panel.id = 'studio-guide-panel';
    panel.hidden = true;
    panel.setAttribute('role','dialog');
    panel.setAttribute('aria-labelledby','studio-guide-title');
    const header = element('div', 'sg-header');
    const title = element('h2', null, ui.title);
    title.id = 'studio-guide-title';
    const close = element('button', 'sg-close', '×');
    close.type = 'button';
    close.setAttribute('aria-label', ui.close);
    header.append(title, close);
    const log = element('div', 'sg-log');
    log.setAttribute('role','log');
    log.setAttribute('aria-label', ui.title);
    log.setAttribute('aria-live','polite');
    log.setAttribute('tabindex','0');
    const chips = element('div', 'sg-chips');
    const form = element('form', 'sg-form');
    const input = element('input');
    input.type = 'text';
    input.maxLength = 220;
    input.autocomplete = 'off';
    input.placeholder = ui.input;
    input.setAttribute('aria-label', ui.input);
    const send = element('button', 'sg-send', ui.send);
    send.type = 'submit';
    form.append(input, send);
    panel.append(header, log, chips, form);
    root.append(panel, trigger);
    document.body.append(root);
    matchLauncherSurface(trigger);

    function link(label, url) {
      const a = element('a', 'sg-link', label);
      const target = new URL(url, location.origin);
      if (language !== 'en' || new URLSearchParams(location.search).has('lang')) target.searchParams.set('lang', language);
      a.href = target.pathname + target.search + target.hash;
      return a;
    }
    function bubble(items, fromUser = false) {
      const node = element('div', fromUser ? 'sg-message sg-user' : 'sg-message');
      for (const item of items) {
        if (typeof item === 'string') node.append(element('p', null, item));
        else node.append(item);
      }
      log.append(node);
      log.scrollTop = log.scrollHeight;
    }
    bubble([ui.greeting]);
    const catalogueLink = () => link(t('Explore the collection'), '/catalogue/');
    const contactLink = () => link(t('Contact the studio'), '/about/#order');
    function answerFAQ(intent) {
      switch (intent) {
        case 'order': return [t(siteTerms.order), contactLink()];
        case 'domestic': return [t(siteTerms.russia), link(t('Delivery and orders'), '/about/#delivery')];
        case 'delivery': return [ui.international + ' — ' + t(siteTerms.international), ui.russia + ' — ' + t(siteTerms.russia), link(t('Delivery and orders'), '/about/#delivery')];
        case 'custom': return [ui.custom, contactLink()];
        case 'candles': return [t('100 ml · Natural soy wax'), link(t('Candles'), '/catalogue/#candles')];
        case 'material': return [t(siteTerms.material), catalogueLink()];
        case 'product': return [ui.askName, catalogueLink()];
        default: return [ui.fallback, contactLink()];
      }
    }
    function matchingProducts(question, items) {
      const text = clean(question);
      if (!text) return [];
      const words = new Set(text.split(' '));
      const hits = [];
      for (const piece of items) {
        const aliases = [piece.name, t(piece.name), piece.slug, ...Object.values(piece.markets).map(m => m.sku).filter(Boolean)];
        let best = 0;
        for (const raw of aliases) {
          const alias = clean(raw);
          if (!alias) continue;
          const tokens = alias.split(' ');
          const exact = (' ' + text + ' ').includes(' ' + alias + ' ');
          const compoundScript = /[\p{Script=Han}\p{Script=Katakana}\p{Script=Hiragana}]/u.test(alias);
          const match = exact || (compoundScript && text.includes(alias)) || (tokens.length > 1 && tokens.every(w => words.has(w)));
          if (match) best = Math.max(best, alias.length);
        }
        if (best) hits.push({piece, best});
      }
      const top = Math.max(0, ...hits.map(hit => hit.best));
      return hits.filter(hit => hit.best === top).map(hit => hit.piece);
    }
    function describe(piece) {
      const result = [link(t(piece.name) + ' · ' + t(piece.group), piece.url), t(piece.material)];
      const prices = window.monfloerCatalogue.priceGroup(piece, 'price');
      if (prices.childNodes.length) {
        const line = document.createElement('p');
        line.append(prices);
        result.push(line);
      }
      const offers = Object.entries(piece.markets);
      const statuses = new Set(offers.map(([, offer]) => offer.stock));
      if (statuses.size === 1) {
        result.push(t(offers[0][1].stock) || ui.confirm);
      } else {
        for (const [market, offer] of offers) result.push(ui[market] + ' — ' + (t(offer.stock) || ui.confirm));
      }
      return result;
    }
    let pending = false;
    async function ask(question, chosenIntent) {
      if (pending || !question.trim()) return;
      pending = true;
      send.disabled = true;
      bubble([question], true);
      input.value = '';
      try {
        const intent = chosenIntent || classify(question);
        if (chosenIntent || ['delivery','domestic','order','custom'].includes(intent)) {
          bubble(answerFAQ(intent));
          return;
        }
        const items = await catalogue();
        let hits = matchingProducts(question, items);
        if (!hits.length && intent === 'product') {
          hits = items.filter(item => item.url.replace(/\/$/,'') === location.pathname.replace(/\/$/,''));
        }
        if (hits.length) {
          const messages = hits.flatMap(describe);
          messages.push(contactLink());
          bubble(messages);
        } else bubble(answerFAQ(intent));
      } catch {
        bubble([ui.unavailable, catalogueLink()]);
      } finally {
        pending = false;
        send.disabled = false;
      }
    }
    for (const intent of ['delivery','order','product','custom']) {
      const question = intent === 'product' ? ui.lookup : t(labels[intent]);
      const chip = element('button', null, question);
      chip.type = 'button';
      chip.addEventListener('click', () => ask(question, intent));
      chips.append(chip);
    }
    function toggle(open, restoreFocus = true) {
      panel.hidden = !open;
      trigger.setAttribute('aria-expanded', String(open));
      if (open) {
        if (matchMedia('(pointer:coarse)').matches) close.focus({preventScroll:true});
        else input.focus({preventScroll:true});
      } else if (restoreFocus) trigger.focus({preventScroll:true});
    }
    trigger.addEventListener('click', () => toggle(panel.hidden));
    close.addEventListener('click', () => toggle(false));
    root.addEventListener('keydown', event => { if (event.key === 'Escape' && !panel.hidden) toggle(false); });
    form.addEventListener('submit', event => { event.preventDefault(); ask(input.value); });
    const modalObserver = new MutationObserver(() => {
      if (!panel.hidden && document.querySelector('dialog[open]')) toggle(false, false);
    });
    modalObserver.observe(document.body, {subtree:true,attributes:true,attributeFilter:['open']});
  }
  start().catch(() => { /* Core catalogue and contact links work independently. */ });
})();
