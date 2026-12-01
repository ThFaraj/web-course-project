// Member 3: one vitrine, its categories and its products (FR5)
let vitrine;

async function main() {
  await initPage();
  try {
    vitrine = await api.get(`/api/vitrines/${encodeURIComponent(getParam('id'))}`);
  } catch (err) {
    document.querySelector('main').innerHTML = `
      <div class="panel empty"><h1>Vitrine not found</h1><p>It may be closed for now.</p>
      <a class="btn" href="/">See all vitrines</a></div>`;
    return;
  }

  document.title = `${vitrine.name} – Vitrine`;
  const contact = [
    vitrine.contact_phone ? `Phone: ${escapeHtml(vitrine.contact_phone)}` : '',
    vitrine.contact_email ? `Email: <a href="mailto:${escapeHtml(vitrine.contact_email)}">${escapeHtml(vitrine.contact_email)}</a>` : '',
  ].filter(Boolean).join('<br>');

  document.getElementById('vitrine-head').innerHTML = `
    <div class="vitrine-head">
      <img class="logo" src="${imageSrc(vitrine.logo_url)}" alt="" ${IMG_FALLBACK}>
      <div>
        <h1>${escapeHtml(vitrine.name)}</h1>
        <p class="muted">${escapeHtml(vitrine.description || '')}</p>
        <p class="small">${contact}</p>
      </div>
    </div>`;

  renderChips(null);
  loadProducts(null);
}

// "All" + one chip per category; the active chip filters the products
function renderChips(activeId) {
  const total = vitrine.categories.reduce((sum, c) => sum + c.product_count, 0);
  const chips = [{ id: null, name: 'All', product_count: total }, ...vitrine.categories];
  const box = document.getElementById('category-chips');
  box.innerHTML = chips.map((c) => `
    <button type="button" class="chip${c.id === activeId ? ' active' : ''}" aria-pressed="${c.id === activeId}"
            data-id="${c.id ?? ''}">${escapeHtml(c.name)} (${c.product_count})</button>`).join('');

  box.querySelectorAll('.chip').forEach((chip) => chip.addEventListener('click', () => {
    const id = chip.dataset.id ? Number(chip.dataset.id) : null;
    renderChips(id);
    loadProducts(id);
  }));
}

async function loadProducts(categoryId) {
  let url = `/api/products?vitrine_id=${vitrine.id}`;
  if (categoryId) url += `&category_id=${categoryId}`;
  const products = await api.get(url);
  document.getElementById('products').innerHTML = products.length
    ? products.map((p) => productCardHTML(p)).join('')
    : '<p class="empty">Nothing in this category yet.</p>';
}

main();
