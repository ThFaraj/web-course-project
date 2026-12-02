// Member 3: product details and the favorite button (FR7) · design screens 06 and 13
// Integration point with Member 4: "Add to cart" calls POST /api/cart/items.
let product;
let user;
let cart = null; // the customer's cart, for the "one vitrine per cart" note
let quantity = 1;
const MAX_QTY = 99;

async function main() {
  user = await initPage();
  renderShopFooter();
  try {
    product = await api.get(`/api/products/${encodeURIComponent(getParam('id'))}`);
  } catch (err) {
    document.getElementById('product').innerHTML = `
      <div class="card empty-box"><h1 class="page-title">Product not found</h1>
        <p class="muted">${escapeHtml(err.message)}. It may have been removed, or its vitrine is closed for now.</p>
        <a class="btn btn-p" href="/shop/search.html">Back to search</a></div>`;
    return;
  }
  if (isCustomer()) cart = await api.get('/api/cart').catch(() => null);
  render();
}

const isCustomer = () => user && user.role === 'customer';
const available = () => product.availabilityStatus === 'available';

function render() {
  const p = product;
  document.title = `${p.name} – Vitrine`;
  const vitrineLink = `/shop/vitrine.html?id=${encodeURIComponent(p.vitrineId)}`;
  document.getElementById('crumbs').innerHTML = `<a href="/">Home</a> / <a href="${vitrineLink}">${escapeHtml(p.vitrineName)}</a> /
    <a href="${vitrineLink}&category=${encodeURIComponent(p.categoryId)}">${escapeHtml(p.categoryName)}</a>`;

  document.getElementById('product').innerHTML = `
    <div class="p-split">
      <div class="p-photo">
        <img class="${available() ? '' : 'pimg-off'}" src="${imageSrc(p.image)}" alt="${escapeHtml(p.name)}" ${IMG_FALLBACK}>
        <span id="fav-slot">${user && !isCustomer() ? '' : favButtonHTML(p.id, p.isFavorite)}</span>
      </div>
      <div class="card p-info">
        <div class="p-top">
          <a class="p-shop" href="${vitrineLink}">${shopLogoHTML(p.vitrineName, p.vitrineLogo, 24)}${escapeHtml(p.vitrineName)}</a>
          <h1>${escapeHtml(p.name)}</h1>
          <p class="num p-price">${shopMoney(p.price)}</p>
          ${available() ? `<span class="ok">${shopIcon('check', 16)}Available</span>` : `<span class="na">${shopIcon('off', 16)}Unavailable for now</span>`}
        </div>
        <p class="p-desc">${escapeHtml(p.description || 'No description yet.')}</p>
        ${buyHTML()}
        <section class="sold-by">
          <h2>Sold by ${escapeHtml(p.vitrineName)}</h2>
          <dl><dt>Category</dt><dd>${escapeHtml(p.categoryName)}</dd>
              <dt>Contact</dt><dd style="overflow-wrap:anywhere">${escapeHtml(p.vitrineContact || 'No contact information yet.')}</dd></dl>
        </section>
      </div>
    </div>`;

  // the heart (guests are sent to the login page by wireFavButtons)
  const favIds = new Set(p.isFavorite ? [p.id] : []);
  wireFavButtons(document.getElementById('product'), user, favIds, (id, saved) => { product.isFavorite = saved; });

  if (isCustomer() && available()) {
    document.getElementById('dec').addEventListener('click', () => setQuantity(quantity - 1));
    document.getElementById('inc').addEventListener('click', () => setQuantity(quantity + 1));
    document.getElementById('add-to-cart').addEventListener('click', () => { void addToCart(); });
  }
}

// Quantity stepper + "Add to cart" for customers; a short note for everyone else
function buyHTML() {
  if (!isCustomer()) {
    if (user) return '<p class="muted p-note">Only customer accounts can order or save favorites.</p>';
    return `<a class="btn btn-p" href="/auth/login.html?next=${encodeURIComponent(location.pathname + location.search)}">Log in to order</a>`;
  }
  if (!available()) {
    return `<button class="btn btn-p" type="button" disabled>Unavailable</button>
      <p class="muted p-note">${shopIcon('info', 16)}The vitrine has paused this product. Save it to favorites and check back later.</p>`;
  }
  return `
    <div class="buy-row">
      <div class="qty-box"><span id="qty-label" class="qty-label">Quantity</span>
        <div class="qty" role="group" aria-labelledby="qty-label">
          <button type="button" id="dec" aria-label="Decrease quantity" disabled>−</button>
          <output class="num" id="qty" aria-live="polite">1</output>
          <button type="button" id="inc" aria-label="Increase quantity">+</button></div></div>
      <button class="btn btn-p" type="button" id="add-to-cart">${addLabel()}</button>
    </div>
    <p class="muted p-note" id="cart-note">${shopIcon('info', 16)}<span>${cartNoteText()}</span></p>`;
}

const addLabel = () => `Add to cart · ${shopMoney(product.price * quantity)}`;

function cartNoteText() {
  if (cart && cart.itemCount && cart.vitrine) {
    return cart.vitrine.id === product.vitrineId
      ? `A cart holds products from one vitrine. Your cart is from ${escapeHtml(cart.vitrine.name)}.`
      : `A cart holds products from one vitrine. Your cart is from ${escapeHtml(cart.vitrine.name)}, so adding this starts a new cart.`;
  }
  return 'A cart holds products from one vitrine. You can send it as one request.';
}

function setQuantity(value) {
  quantity = Math.min(MAX_QTY, Math.max(1, value));
  document.getElementById('qty').textContent = quantity;
  document.getElementById('dec').disabled = quantity <= 1;
  document.getElementById('inc').disabled = quantity >= MAX_QTY;
  document.getElementById('add-to-cart').textContent = addLabel();
}

// Calls Member 4's API
async function addToCart() {
  const button = document.getElementById('add-to-cart');
  button.disabled = true;
  try {
    cart = await api.post('/api/cart/items', { productId: product.id, quantity });
    showAddedToast();
    document.querySelector('#cart-note span').innerHTML = cartNoteText();
  } catch (err) {
    // 409 single-vitrine rule: offer to start a new cart with this product
    if (err.code === 'CART_OTHER_VITRINE'
        && confirm(`${err.message}\n\nEmpty your cart and add this product instead?`)) {
      try {
        await api.del('/api/cart');
        cart = null;
        button.disabled = false;
        return addToCart();
      } catch (err2) {
        toast(err2.message, 'error');
      }
    } else if (err.code !== 'CART_OTHER_VITRINE') {
      toast(err.message, 'error');
    }
  }
  button.disabled = false;
}

// The design's dark toast: photo, "Added to cart", what was added, and a "View cart" link
function showAddedToast() {
  document.querySelectorAll('.toast').forEach((old) => old.remove());
  const box = document.createElement('div');
  box.className = 'toast added-toast';
  box.setAttribute('role', 'status');
  const count = cart && cart.itemCount ? ` · ${plural(cart.itemCount, 'item')} in your cart` : '';
  box.innerHTML = `
    <img src="${imageSrc(product.image)}" alt="" ${IMG_FALLBACK}>
    <div><b>${shopIcon('check', 16)}Added to cart</b>
      <span>${quantity} × ${escapeHtml(product.name)}${count}</span></div>
    <a href="/orders/cart.html">View cart</a>`;
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 5000);
}

void main();
