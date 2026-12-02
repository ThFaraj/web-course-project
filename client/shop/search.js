// Member 3: keyword search + filters by vitrine, category, price and availability (FR6) · design screen 04
// Every filter goes to the server (GET /api/products). The page only draws what comes back.
let user;
let favIds;
const state = { q: '', vitrineIds: new Set(), categoryIds: new Set(), minPrice: '', maxPrice: '', availableOnly: false };
let facets = { vitrines: [], categories: [] }; // the checkbox lists, with counts

async function main() {
  user = await initPage();
  renderShopFooter();
  favIds = await shopFavoriteIds(user);
  readUrl();

  const form = document.getElementById('search-form');
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    state.q = form.elements.q.value.trim();
    void search();
  });
  document.getElementById('min-price').addEventListener('change', (e) => { state.minPrice = e.target.value; void search(); });
  document.getElementById('max-price').addEventListener('change', (e) => { state.maxPrice = e.target.value; void search(); });
  document.getElementById('available-only').addEventListener('change', (e) => { state.availableOnly = e.target.checked; void search(); });
  document.getElementById('clear-all').addEventListener('click', () => {
    Object.assign(state, { vitrineIds: new Set(), categoryIds: new Set(), minPrice: '', maxPrice: '', availableOnly: false });
    void search();
  });
  // one handler for every checkbox in the two lists
  document.querySelector('.filters').addEventListener('change', (event) => {
    const box = event.target;
    const lists = { vitrine: state.vitrineIds, category: state.categoryIds };
    const set = lists[box.name];
    if (!set) return;
    if (box.checked) set.add(box.value); else set.delete(box.value);
    void search();
  });
  // the "x" buttons above the results remove one filter
  document.getElementById('active-filters').addEventListener('click', (event) => {
    const button = event.target.closest('[data-unset]');
    if (!button) return;
    const [kind, value] = button.dataset.unset.split(':');
    if (kind === 'vitrine') state.vitrineIds.delete(value);
    if (kind === 'category') state.categoryIds.delete(value);
    if (kind === 'price') { state.minPrice = ''; state.maxPrice = ''; }
    if (kind === 'available') state.availableOnly = false;
    void search();
  });
  if (favIds) wireFavButtons(document.getElementById('results'), user, favIds);

  void search();
}

// The filters live in the address (?q=coffee&maxPrice=60), so reloading or sharing the link keeps them
function readUrl() {
  const list = (name) => new Set((getParam(name) || '').split(',').filter(Boolean));
  state.q = getParam('q') || '';
  state.vitrineIds = list('vitrineId');
  state.categoryIds = list('categoryId');
  state.minPrice = getParam('minPrice') || '';
  state.maxPrice = getParam('maxPrice') || '';
  state.availableOnly = getParam('availability') === 'available';
}

// Only the filters that have a value:  q=coffee&maxPrice=60
function params(withLists) {
  const p = new URLSearchParams();
  if (state.q) p.set('q', state.q);
  if (withLists && state.vitrineIds.size) p.set('vitrineId', [...state.vitrineIds].join(','));
  if (withLists && state.categoryIds.size) p.set('categoryId', [...state.categoryIds].join(','));
  if (state.minPrice !== '') p.set('minPrice', state.minPrice);
  if (state.maxPrice !== '') p.set('maxPrice', state.maxPrice);
  if (state.availableOnly) p.set('availability', 'available');
  return p;
}

async function search() {
  if (state.minPrice !== '' && state.maxPrice !== '' && Number(state.minPrice) > Number(state.maxPrice)) {
    toast('The minimum price cannot be higher than the maximum price', 'error');
    return;
  }
  const full = params(true);
  const query = full.toString();
  history.replaceState(null, '', query ? `${location.pathname}?${query}` : location.pathname);

  try {
    // 1) without the vitrine and category ticks: this fills the two checkbox lists and their counts
    // 2) with them: the results (one request is enough when nothing is ticked)
    const ticked = state.vitrineIds.size || state.categoryIds.size;
    const [base, products] = await Promise.all([
      api.get(`/api/products?${params(false)}`),
      ticked ? api.get(`/api/products?${full}`) : null,
    ]);
    buildFacets(base);
    renderFilters();
    renderResults(products || base);
  } catch (err) {
    toast(err.message, 'error'); // e.g. 400 "minPrice must be a number"
  }
}

// Count the products per vitrine and per category
function buildFacets(products) {
  const vitrines = new Map();
  const categories = new Map();
  for (const p of products) {
    const v = vitrines.get(p.vitrineId) || { id: p.vitrineId, name: p.vitrineName, count: 0 };
    v.count += 1;
    vitrines.set(p.vitrineId, v);
    // categories only for the ticked vitrines (or all, when none is ticked)
    if (state.vitrineIds.size && !state.vitrineIds.has(p.vitrineId)) continue;
    const c = categories.get(p.categoryId) || { id: p.categoryId, name: p.categoryName, vitrineName: p.vitrineName, count: 0 };
    c.count += 1;
    categories.set(p.categoryId, c);
  }
  const byName = (a, b) => a.name.localeCompare(b.name);
  facets = { vitrines: [...vitrines.values()].sort(byName), categories: [...categories.values()].sort(byName) };
  // two vitrines may both have a "Gifts" category: then add the vitrine's name
  const seen = {};
  facets.categories.forEach((c) => { seen[c.name] = (seen[c.name] || 0) + 1; });
  facets.categories.forEach((c) => { c.label = seen[c.name] > 1 ? `${c.name} · ${c.vitrineName}` : c.name; });
}

function checkHTML(name, item, set) {
  return `<label class="check"><input type="checkbox" name="${name}" value="${escapeHtml(item.id)}"${set.has(item.id) ? ' checked' : ''}>
            <span>${escapeHtml(item.label || item.name)}</span><span class="muted num">(${item.count})</span></label>`;
}

function renderFilters() {
  const vitrineBox = document.getElementById('vitrine-filters');
  const categoryBox = document.getElementById('category-filters');
  vitrineBox.innerHTML = facets.vitrines.map((v) => checkHTML('vitrine', v, state.vitrineIds)).join('')
    || '<p class="muted" style="font-size:13px">No vitrines match.</p>';
  categoryBox.innerHTML = facets.categories.map((c) => checkHTML('category', c, state.categoryIds)).join('')
    || '<p class="muted" style="font-size:13px">No categories match.</p>';
  document.getElementById('q').value = state.q;
  document.getElementById('min-price').value = state.minPrice;
  document.getElementById('max-price').value = state.maxPrice;
  document.getElementById('available-only').checked = state.availableOnly;
}

function renderResults(products) {
  const vitrineCount = new Set(products.map((p) => p.vitrineId)).size;
  document.getElementById('title').textContent = state.q
    ? `${plural(products.length, 'result')} for “${state.q}”`
    : `${plural(products.length, 'product')}`;
  document.getElementById('subtitle').textContent = products.length ? `From ${plural(vitrineCount, 'vitrine')}` : '';
  document.title = state.q ? `${state.q} – Search – Vitrine` : 'Search – Vitrine';

  // "Filtered by" buttons: one per filter that is on
  const chip = (key, text) => `<button class="btn btn-sm" type="button" data-unset="${escapeHtml(key)}"
      aria-label="Remove filter: ${escapeHtml(text)}">${escapeHtml(text)} ${shopIcon('close', 14)}</button>`;
  const nameOf = (list, id) => list.find((item) => item.id === id)?.label || list.find((item) => item.id === id)?.name || 'Removed';
  const chips = [
    ...[...state.vitrineIds].map((id) => chip(`vitrine:${id}`, nameOf(facets.vitrines, id))),
    ...[...state.categoryIds].map((id) => chip(`category:${id}`, nameOf(facets.categories, id))),
    ...(state.minPrice !== '' || state.maxPrice !== ''
      ? [chip('price:', `SAR ${state.minPrice || '0'} – ${state.maxPrice || 'any'}`)] : []),
    ...(state.availableOnly ? [chip('available:', 'Available only')] : []),
  ];
  document.getElementById('active-filters').innerHTML = chips.length
    ? `<span class="muted" style="font-size:13px">Filtered by</span>${chips.join('')}` : '';

  const box = document.getElementById('results');
  box.innerHTML = products.length
    ? products.map((p) => productCardHTML(p, { showVitrine: true, favorite: favIds ? favIds.has(p.id) : null })).join('')
    : `<div class="card empty-box" style="grid-column:1/-1"><h2 style="font-size:15px;font-weight:600">Nothing matches</h2>
         <p class="muted">Try another word, or remove a filter.</p></div>`;
}

void main();
