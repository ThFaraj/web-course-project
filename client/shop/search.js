// Member 3: keyword search + filters by vitrine, category, price and availability (FR6)
let allCategories = [];

async function main() {
  await initPage();
  const form = document.getElementById('filters');

  // Fill the drop-downs once
  const [vitrines, categories] = await Promise.all([api.get('/api/vitrines'), api.get('/api/categories')]);
  allCategories = categories;
  form.elements.vitrine_id.innerHTML += vitrines
    .map((v) => `<option value="${v.id}">${escapeHtml(v.name)}</option>`).join('');
  fillCategories(form);

  form.elements.vitrine_id.addEventListener('change', () => fillCategories(form));
  form.addEventListener('submit', (event) => {
    event.preventDefault();
    search(form);
  });

  form.elements.q.value = getParam('q') || ''; // keyword typed on the home page
  search(form);
}

// Categories belong to a vitrine: once a vitrine is chosen, show only its categories
function fillCategories(form) {
  const vitrineId = form.elements.vitrine_id.value;
  const list = vitrineId ? allCategories.filter((c) => String(c.vitrine_id) === vitrineId) : allCategories;
  form.elements.category_id.innerHTML = '<option value="">All categories</option>' + list
    .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}${vitrineId ? '' : ` (${escapeHtml(c.vitrine_name)})`}</option>`)
    .join('');
}

async function search(form) {
  const { min_price: min, max_price: max } = form.elements;
  if (min.value && max.value && Number(min.value) > Number(max.value)) {
    toast('Min price cannot be higher than max price', 'error');
    return;
  }

  // Only send the filters that have a value:  ?q=coffee&max_price=60
  const params = new URLSearchParams();
  for (const [key, value] of new FormData(form)) {
    if (value !== '') params.append(key, value);
  }

  try {
    const products = await api.get(`/api/products?${params}`);
    document.getElementById('result-count').textContent = plural(products.length, 'result');
    document.getElementById('results').innerHTML = products.length
      ? products.map((p) => productCardHTML(p)).join('')
      : '<p class="empty">Nothing matches these filters. Try removing one.</p>';
  } catch (err) {
    toast(err.message, 'error'); // e.g. 400 "min_price must be a number"
  }
}

main();
