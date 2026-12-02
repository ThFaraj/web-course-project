// Member 3: one vitrine, its categories and its products (FR5) · design screens 05 and 12
let user;
let favIds;
let vitrine;
let activeCategory = null; // null = All products

async function main() {
  user = await initPage();
  renderShopFooter();
  try {
    vitrine = await api.get(`/api/vitrines/${encodeURIComponent(getParam('id'))}`);
  } catch (err) {
    document.getElementById('vitrine-head').outerHTML = `
      <section class="card empty-box"><h1 class="page-title">Vitrine not found</h1>
        <p class="muted">${escapeHtml(err.message)}. It may be closed for now.</p><a class="btn btn-p" href="/">See all vitrines</a></section>`;
    document.getElementById('vitrine-body').remove();
    return;
  }
  favIds = await shopFavoriteIds(user);
  activeCategory = vitrine.categories.some((c) => c.id === getParam('category')) ? getParam('category') : null;

  document.title = `${vitrine.name} – Vitrine`;
  document.getElementById('crumbs').innerHTML = `<a href="/">Home</a> / <span>${escapeHtml(vitrine.name)}</span>`;
  const total = vitrine.categories.reduce((sum, c) => sum + c.productCount, 0);
  document.getElementById('vitrine-head').innerHTML = `
    ${shopLogoHTML(vitrine.name, vitrine.logo, 80)}
    <div>
      <h1>${escapeHtml(vitrine.name)}</h1>
      <p class="muted" style="font-size:15px"><b class="num" style="color:#1A1C1E">${total}</b> ${total === 1 ? 'product' : 'products'} ·
        <b class="num" style="color:#1A1C1E">${vitrine.categories.length}</b> ${vitrine.categories.length === 1 ? 'category' : 'categories'}</p>
      ${vitrine.description ? `<p class="about">${escapeHtml(vitrine.description)}</p>` : ''}
    </div>`;
  document.getElementById('contact').textContent = vitrine.contactInfo || 'No contact information yet.';

  const onCategory = (event) => {
    const button = event.target.closest('[data-cat]');
    if (!button) return;
    activeCategory = button.dataset.cat || null;
    const url = new URL(location.href);
    if (activeCategory) url.searchParams.set('category', activeCategory); else url.searchParams.delete('category');
    history.replaceState(null, '', url);
    renderCategories();
    void loadProducts();
  };
  document.getElementById('cat-nav').addEventListener('click', onCategory);
  document.getElementById('cat-chips').addEventListener('click', onCategory);
  if (favIds) wireFavButtons(document.getElementById('products'), user, favIds);

  renderCategories();
  void loadProducts();
  if (user && user.role === 'customer') void showCart();
}

// "All products" + one entry per category: a list on the side (desktop), chips above the products (phone)
function renderCategories() {
  const total = vitrine.categories.reduce((sum, c) => sum + c.productCount, 0);
  const entries = [{ id: '', name: 'All products', productCount: total }, ...vitrine.categories];
  const on = (c) => (c.id || null) === activeCategory;
  const navButtons = entries.map((c) => `
    <button type="button" data-cat="${escapeHtml(c.id)}" aria-pressed="${on(c)}">
      <span>${escapeHtml(c.name)}</span><span class="num${on(c) ? '' : ' muted'}">${c.productCount}</span></button>`);
  document.getElementById('cat-nav').innerHTML = '<h2>Categories</h2>' + navButtons.join('');
  document.getElementById('cat-chips').innerHTML = entries.map((c) => `
    <button type="button" class="chip${on(c) ? ' chip-on' : ''}" data-cat="${escapeHtml(c.id)}" aria-pressed="${on(c)}">
      ${escapeHtml(c.id ? c.name : 'All')} <span class="num${on(c) ? '' : ' muted'}">${c.productCount}</span></button>`).join('');
}

// Products grouped by category, like the design (one section per category)
async function loadProducts() {
  const box = document.getElementById('products');
  let url = `/api/products?vitrineId=${encodeURIComponent(vitrine.id)}`;
  if (activeCategory) url += `&categoryId=${encodeURIComponent(activeCategory)}`;
  try {
    const products = await api.get(url);
    const sections = vitrine.categories
      .filter((c) => !activeCategory || c.id === activeCategory)
      .map((c) => ({ ...c, products: products.filter((p) => p.categoryId === c.id) }))
      .filter((c) => c.products.length);

    box.innerHTML = sections.length ? sections.map((c) => `
      <section class="cat-section" aria-labelledby="cat-${escapeHtml(c.id)}">
        <div class="cat-title"><h2 id="cat-${escapeHtml(c.id)}">${escapeHtml(c.name)}</h2>
          <span class="muted num" style="font-size:15px">${c.products.length}</span>
          ${c.description ? `<p class="muted">${escapeHtml(c.description)}</p>` : ''}</div>
        <div class="r-g3" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px">
          ${c.products.map((p) => productCardHTML(p, { favorite: favIds ? favIds.has(p.id) : null })).join('')}</div>
      </section>`).join('')
      : '<div class="card empty-box"><p>Nothing here yet. This vitrine has not added products to this category.</p></div>';
  } catch (err) {
    box.innerHTML = `<div class="card empty-box"><p>${escapeHtml(err.message)}</p></div>`;
  }
}

// "Your cart": shown when the customer's cart has items (Member 4's API)
async function showCart() {
  try {
    const cart = await api.get('/api/cart');
    if (!cart.itemCount || !cart.vitrine) return;
    document.getElementById('cart-box').innerHTML = `
      <section class="card side-card" aria-labelledby="cart-title">
        <h2 id="cart-title">Your cart</h2>
        <span class="muted" style="font-size:15px">${plural(cart.itemCount, 'item')} from ${escapeHtml(cart.vitrine.name)}</span>
        <div class="side-total"><span class="muted" style="font-size:15px">Estimated total</span>
          <span class="num" style="font-weight:700">${shopMoney(cart.total)}</span></div>
        <a class="btn" href="/orders/cart.html" style="width:100%">View cart</a>
      </section>`;
  } catch {
    // no cart box: the rest of the page still works
  }
}

void main();
