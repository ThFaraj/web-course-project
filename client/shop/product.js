// Member 3: product details and the favorite button (FR7).
// Integration point with Member 4: "Add to cart" calls POST /api/cart/items.
let product;
let user;

async function main() {
  user = await initPage();
  try {
    product = await api.get(`/api/products/${encodeURIComponent(getParam('id'))}`);
  } catch (err) {
    document.getElementById('product').innerHTML = `
      <div class="panel empty"><h1>Product not found</h1>
      <a class="btn" href="/shop/search.html">Back to search</a></div>`;
    return;
  }
  render();
}

function render() {
  const p = product;
  const isCustomer = user && user.role === 'customer';
  document.title = `${p.name} – Vitrine`;

  document.getElementById('product').innerHTML = `
    <div class="detail">
      <img class="detail-img" src="${imageSrc(p.image_url)}" alt="${escapeHtml(p.name)}" ${IMG_FALLBACK}>
      <div>
        <a href="/shop/vitrine.html?id=${p.vitrine_id}">${escapeHtml(p.vitrine_name)}</a>
        <h1>${escapeHtml(p.name)}</h1>
        <p class="price">${money(p.price)}</p>
        <p><span class="badge ${p.is_available ? 'available' : 'unavailable'}">${p.is_available ? 'available' : 'unavailable'}</span>
           <span class="muted small">Category: ${escapeHtml(p.category_name)}</span></p>
        <p>${escapeHtml(p.description || 'No description yet.')}</p>
        ${isCustomer ? customerActionsHTML(p) : visitorNoteHTML()}
        <div class="contact-box">
          <h3>Questions? Contact the vitrine</h3>
          <p class="small">${p.vitrine_phone ? `Phone: ${escapeHtml(p.vitrine_phone)}<br>` : ''}${p.vitrine_email ? `Email: ${escapeHtml(p.vitrine_email)}` : ''}</p>
        </div>
      </div>
    </div>`;

  if (isCustomer) {
    document.getElementById('add-to-cart').addEventListener('click', () =>
      addToCart(Number(document.getElementById('quantity').value)));
    document.getElementById('favorite').addEventListener('click', toggleFavorite);
  }
}

function customerActionsHTML(p) {
  return `
    <div class="buy-box">
      <label>Quantity <input id="quantity" type="number" min="1" step="1" value="1"></label>
      <button type="button" class="btn" id="add-to-cart" ${p.is_available ? '' : 'disabled'}>Add to cart</button>
      <button type="button" class="btn secondary" id="favorite">${p.is_favorite ? 'Remove from favorites' : 'Save to favorites'}</button>
    </div>`;
}

function visitorNoteHTML() {
  if (!user) return '<p class="notice"><a href="/auth/login.html">Log in</a> as a customer to order or save favorites.</p>';
  return '<p class="muted small">Only customer accounts can order or save favorites.</p>';
}

// Calls Member 4's API
async function addToCart(quantity) {
  try {
    await api.post('/api/cart/items', { product_id: product.id, quantity });
    toast('Added to your cart');
  } catch (err) {
    // 409 single-vitrine rule: offer to start a new cart with this product
    if (err.code === 'CART_OTHER_VITRINE' && confirm(`${err.message}\n\nEmpty your cart and add this product instead?`)) {
      await api.del('/api/cart');
      return addToCart(quantity);
    }
    toast(err.message, 'error');
  }
}

async function toggleFavorite() {
  try {
    if (product.is_favorite) {
      await api.del(`/api/favorites/${product.id}`);
      product.is_favorite = 0;
      toast('Removed from favorites');
    } else {
      await api.post('/api/favorites', { product_id: product.id });
      product.is_favorite = 1;
      toast('Saved to favorites');
    }
    document.getElementById('favorite').textContent = product.is_favorite ? 'Remove from favorites' : 'Save to favorites';
  } catch (err) {
    toast(err.message, 'error');
  }
}

main();
