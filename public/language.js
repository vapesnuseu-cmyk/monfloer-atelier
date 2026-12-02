const SUPPORTED_LANGUAGES = ['en','zh','hi','es','ar','fr','bn','pt','id','ur','ru'];
const currentUrl = new URL(location.href);
function storedLanguage() {
  try { return localStorage.getItem('monfloer-language'); } catch { return null; }
}
const requestedLanguage = currentUrl.searchParams.get('lang') || storedLanguage() || 'en';
const language = SUPPORTED_LANGUAGES.includes(requestedLanguage) ? requestedLanguage : 'en';
document.documentElement.lang = language;
document.documentElement.dir = ['ar', 'ur'].includes(language) ? 'rtl' : 'ltr';
let phrases = {enquiryTemplate:'Hello monfloér, I’m interested in {piece} ({price}). Could you confirm availability and delivery?'};
window.monfloerText = text => phrases[text] || text;
window.monfloerFormat = (key, values) => window.monfloerText(key).replace(/\{(\w+)\}/g, (_, field) => values[field] ?? '');
const picker = document.getElementById('language-picker');
const languageCode = document.querySelector('.locale-code');
function displayLanguage(code) {
  picker.value = code;
  languageCode.textContent = code.toUpperCase();
}
displayLanguage(language);
window.addEventListener('pageshow', () => displayLanguage(document.documentElement.lang));
picker.addEventListener('change', () => {
  const next = new URL(location.href);
  next.searchParams.set('lang', picker.value);
  try { localStorage.setItem('monfloer-language', picker.value); } catch { /* The URL retains the preference. */ }
  location.assign(next);
});
function localLink(link) {
  const href = link.getAttribute('href');
  if ((!currentUrl.searchParams.has('lang') && language === 'en') || !href || href.startsWith('#')) return;
  const target = new URL(href, location.href);
  if (target.origin !== location.origin || /\.(webp|png|pdf|jpe?g)$/i.test(target.pathname)) return;
  target.searchParams.set('lang', language);
  link.href = target.pathname + target.search + target.hash;
}

const movedInformation = document.querySelector('[data-moved-information]');
if (movedInformation) {
  function followInformationBookmark() {
    const target = document.getElementById(location.hash.slice(1));
    if (!target || !movedInformation.contains(target)) return;
    const about = new URL('/about/', location.href);
    about.search = location.search;
    about.hash = location.hash;
    location.replace(about.href);
  }
  window.addEventListener('hashchange', followInformationBookmark);
  followInformationBookmark();
}

function translateText(value) {
  const key = value.trim();
  if (!key) return value;
  const more = key.match(/^View more pieces \((\d+)\)$/);
  if (more) return window.monfloerFormat('View more pieces ({count})', {count:more[1]});
  return phrases[key] ? value.replace(key, () => phrases[key]) : value;
}
const campaignNames = {zh:'流动的银',hi:'चाँदी की लय',es:'Plata en movimiento.',ar:'انسياب الفضة',fr:'L’argent en mouvement.',bn:'রুপোর প্রবাহ',pt:'Prata em movimento.',id:'Perak yang mengalir.',ur:'چاندی کی روانی',ru:'Серебро в движении.'};
function translateTree(root) {
  if (root.nodeType === Node.TEXT_NODE) {
    if (!root.parentElement?.closest('script,style,select,textarea,[translate="no"],[data-campaign-title]')) {
      const result = translateText(root.nodeValue);
      if (result !== root.nodeValue) root.nodeValue = result;
    }
    return;
  }
  if (root.nodeType !== Node.ELEMENT_NODE || root.matches('script,style,textarea,option')) return;
  if (root.matches('a')) localLink(root);
  if (root.dataset.fullPhrase && language !== 'en' && phrases[root.dataset.fullPhrase]) { root.textContent = phrases[root.dataset.fullPhrase]; return; }
  for (const attr of ['aria-label','alt','title']) {
    if (root.hasAttribute(attr)) root.setAttribute(attr, translateText(root.getAttribute(attr)));
  }
  if (root.matches('select')) return;
  if (root.hasAttribute('data-campaign-title') && language !== 'en') {
    root.textContent = campaignNames[language];
    return;
  }
  root.childNodes.forEach(translateTree);
}
function startTranslations() {
  const title = document.title.split(' · ');
  document.title = title.map(part => window.monfloerText(part)).join(' · ');
  translateTree(document.body);
  const observer = new MutationObserver(changes => {
    observer.disconnect();
    for (const change of changes) {
      if (change.type === 'characterData' || change.type === 'attributes') translateTree(change.target);
      else change.addedNodes.forEach(translateTree);
    }
    observe();
  });
  function observe() { observer.observe(document.body, {subtree:true, childList:true, characterData:true, attributes:true, attributeFilter:['alt','aria-label']}); }
  observe();
  window.dispatchEvent(new Event('monfloer-language-ready'));
}
if (language !== 'en') {
  fetch('/locales/' + language + '.json').then(r => {
    if (!r.ok) throw new Error('Language unavailable');
    return r.json();
  }).then(data => { phrases = data; startTranslations(); }).catch(() => {
    document.documentElement.lang = 'en'; document.documentElement.dir = 'ltr'; displayLanguage('en');
  });
}

document.addEventListener('click', event => { const anchor = event.target.closest('a[href]'); if (anchor) localLink(anchor); });
