const get = (selector, root = document) => root.querySelector(selector);
const study = get('#campaign-image');
const studies = [
  { file: 'fold', name: 'The Fold', alt: 'A folded silver loop catching the light against deep burgundy' },
  { file: 'bloom', name: 'The Bloom', alt: 'A three-petalled silver sculpture unfolding against burgundy' }
];
let studyIndex = 0;
function changeStudy(direction) {
  studyIndex = (studyIndex + direction + studies.length) % studies.length;
  const { file, name, alt } = studies[studyIndex];
  get('source', study).srcset = 'assets/' + file + '-mobile.webp';
  const shot = get('img', study);
  shot.src = 'assets/' + file + '.webp';
  shot.alt = alt;
  get('#current-study').textContent = String(studyIndex + 1).padStart(2, '0');
  get('#study-name').textContent = name;
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    shot.animate([{ opacity: .65 }, { opacity: 1 }], { duration: 450 });
  }
}
get('.previous').addEventListener('click', () => changeStudy(-1));
get('.next').addEventListener('click', () => changeStudy(1));

const menu = get('#mobile-menu');
const menuSwitch = get('.menu-switch');
function setMenu(open) {
  menu.hidden = !open;
  menuSwitch.setAttribute('aria-expanded', String(open));
  menuSwitch.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
}
menuSwitch.addEventListener('click', () => setMenu(menu.hidden));
menu.addEventListener('click', () => setMenu(false));
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && !menu.hidden) {
    setMenu(false);
    menuSwitch.focus();
  }
});
matchMedia('(min-width:701px)').addEventListener('change', event => {
  if (event.matches) setMenu(false);
});

const selectedIds = ['flower-ring', 'wave-pendant', 'double-wave-ring', 'flower-pendant', 'x-ring', 'ring-no-25'];
const selection = [...pieces].sort((a, b) => {
  const priority = piece => selectedIds.includes(piece.id) ? selectedIds.indexOf(piece.id) : selectedIds.length;
  return priority(a) - priority(b);
});
const grid = get('#grid');
const more = get('#show-more');
let filter = 'All';
let visibleCount = 6;
function renderCatalogue() {
  const filtered = selection.filter(piece => filter === 'All' || piece.type === filter);
  grid.replaceChildren();
  filtered.slice(0, visibleCount).forEach(piece => {
    const card = document.createElement('button');
    card.className = 'piece';
    card.type = 'button';
    card.dataset.id = piece.id;
    card.setAttribute('aria-label', window.monfloerText(piece.name) + ', €' + piece.price);
    card.innerHTML = '<div class="piece-img"><img loading="lazy" decoding="async" alt=""><span class="piece-plus" aria-hidden="true">+</span></div><div class="piece-text"><h3></h3><span class="piece-price"></span></div><span class="material">Handmade silver</span>';
    get('img', card).src = piece.images[0];
    get('h3', card).textContent = piece.name;
    get('.piece-price', card).textContent = '€' + piece.price;
    card.addEventListener('click', () => showPiece(piece));
    grid.append(card);
  });
  more.hidden = visibleCount >= filtered.length;
  more.textContent = 'View more pieces (' + Math.max(0, filtered.length - visibleCount) + ')';
}
document.querySelectorAll('[data-filter]').forEach(button => button.addEventListener('click', () => {
  document.querySelectorAll('[data-filter]').forEach(other => other.setAttribute('aria-pressed', String(other === button)));
  filter = button.dataset.filter;
  visibleCount = 6;
  renderCatalogue();
}));
more.addEventListener('click', () => {
  const previousCount = grid.children.length;
  visibleCount += 6;
  renderCatalogue();
  grid.children[previousCount]?.focus({ preventScroll: true });
});

const detail = get('#detail-dialog');
const contact = get('#contact-dialog');
let restoreFocus = null;
function openDialog(dialog) {
  if (!document.querySelector('dialog[open]')) restoreFocus = document.activeElement;
  document.querySelectorAll('dialog[open]').forEach(other => other.close());
  dialog.showModal();
  document.body.classList.add('locked');
}
document.querySelectorAll('dialog').forEach(dialog => {
  get('.close-x', dialog).addEventListener('click', () => dialog.close());
  dialog.addEventListener('click', event => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener('close', () => {
    if (!document.querySelector('dialog[open]')) {
      document.body.classList.remove('locked');
      restoreFocus?.focus({ preventScroll: true });
    }
  });
});
function showPiece(piece) {
  const body = get('.detail-body');
  body.innerHTML = '<div class="gallery"><img><div class="gallery-buttons" hidden><button type="button" aria-label="Previous photograph">‹</button><span aria-live="polite"></span><button type="button" aria-label="Next photograph">›</button></div></div><div class="detail-copy"><p class="eyebrow"><span class="rule"></span> The collection</p><h2 id="piece-name"></h2><p class="detail-price"></p><dl><div><dt>Material</dt><dd>Silver</dd></div><div><dt class="size-label"></dt><dd class="piece-size"></dd></div></dl><a class="text-link full-piece">Full piece details</a><button class="primary">Enquire about this piece</button></div>';
  detail.setAttribute('aria-labelledby', 'piece-name');
  get('#piece-name').textContent = piece.name;
  get('.detail-price').textContent = '€' + piece.price;
  get('.full-piece', body).href = piece.url;
  get('.size-label').textContent = piece.type === 'Rings' ? 'Size' : 'Cord';
  get('.piece-size').textContent = piece.detail;
  const picture = get('.gallery img');
  const controls = get('.gallery-buttons');
  let photograph = 0;
  function showPhoto(delta = 0) {
    photograph = (photograph + delta + piece.images.length) % piece.images.length;
    picture.src = piece.images[photograph];
    picture.alt = window.monfloerText(piece.name);
    get('span', controls).textContent = (photograph + 1) + ' / ' + piece.images.length;
  }
  showPhoto();
  if (piece.images.length > 1) {
    controls.hidden = false;
    get('button:first-child', controls).onclick = () => showPhoto(-1);
    get('button:last-child', controls).onclick = () => showPhoto(1);
  }
  get('.primary', body).onclick = () => showContact(piece);
  openDialog(detail);
}
function showContact(piece) {
  get('.enquiry-note').hidden = !piece;
  get('#copy-status').textContent = '';
  get('#enquiry-copy').textContent = piece ? 'Copy your enquiry and send it directly to the studio on Instagram or Telegram.' : 'For orders, sizing or a bespoke piece, send a message directly to the studio.';
  if (piece) get('#enquiry-text').value = window.monfloerFormat('enquiryTemplate', {piece:window.monfloerText(piece.name), price:'€' + piece.price});
  openDialog(contact);
}
contact.setAttribute('aria-label', 'Contact the Monfloér studio');
document.querySelectorAll('[data-contact]').forEach(button => button.addEventListener('click', () => showContact()));
get('#copy-note').addEventListener('click', async () => {
  const note = get('#enquiry-text');
  try {
    await navigator.clipboard.writeText(note.value);
    get('#copy-status').textContent = 'Copied';
  } catch {
    note.focus();
    note.select();
    get('#copy-status').textContent = 'Message selected. Use your device’s Copy command.';
  }
});
renderCatalogue();

window.addEventListener('monfloer-language-ready', renderCatalogue);
