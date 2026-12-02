// Member 4: screens 08 and 14. View the cart, change quantities, remove items, see the estimated total,
// and send the cart to the vitrine as a request (FR8, FR9). A cart holds products from ONE vitrine only.
const BACK_ARROW = `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"></path></svg>`;
let busy = false; // one cart change at a time, so fast clicks cannot send stale quantities

async function main() {
  const user = await initPage('customer');
  if (!user) return;
  loadCart();
}

async function loadCart() {
  const box = document.getElementById('cart');
  const summary = document.getElementById('cart-summary');
  const mbar = document.getElementById('cart-mbar');
  let cart;
  try {
    cart = await api.get('/api/cart');
  } catch (err) {
    summary.textContent = '';
    mbar.hidden = true;
    box.innerHTML = `<div class="card empty-box"><p>${escapeHtml(err.message)}</p></div>`;
    return;
  }

  if (cart.items.length === 0) {
    summary.textContent = 'Your cart is empty';
    mbar.hidden = true;
    box.innerHTML = `<div class="card empty-box"><p>Add products from one vitrine, then send them as a request.</p>
                     <a class="btn btn-p" href="/shop/search.html">Browse products</a></div>`;
    return;
  }

  const vitrineName = escapeHtml(cart.vitrine.name);
  const vitrineLink = `/shop/vitrine.html?id=${encodeURIComponent(cart.vitrine.id)}`;
  const sendText = `Send request to ${vitrineName}`;
  summary.textContent = `${plural(cart.itemCount, 'item')} from ${cart.vitrine.name}`;

  box.innerHTML = `
    <div class="cart-split">
      <section class="card cart-items" aria-label="Cart items">
        <div class="cart-shop">${reqLogoHTML(cart.vitrine, 28)}<a href="${vitrineLink}" style="font-weight:600">${vitrineName}</a>
          <span class="muted" style="font-size:13px;margin-left:auto">One vitrine per cart</span></div>
        ${cart.items.map(rowHTML).join('')}
        <div class="cart-foot">
          <a href="${vitrineLink}">${BACK_ARROW}Keep browsing ${vitrineName}</a>
          <button type="button" class="btn btn-sm btn-ghost" id="empty-cart" style="color:#5F6368">Clear cart</button>
        </div>
      </section>
      <aside class="card cart-summary" aria-label="Request summary">
        <h2 style="font-size:15px;font-weight:600">Request summary</h2>
        <dl><dt>Products</dt><dd class="num">${cart.items.length}</dd><dt>Items</dt><dd class="num">${cart.itemCount}</dd></dl>
        <div class="cart-total"><span style="font-weight:600">Estimated total</span><span class="num">${reqMoney(cart.total)}</span></div>
        <button type="button" class="btn btn-p send-btn" data-send>${sendText}</button>
        <p class="muted" style="font-size:13px">${vitrineName} confirms your request and prepares it for pickup.
          There is no online payment. You can follow its status in <a href="/orders/my-orders.html">My orders</a>.</p>
      </aside>
    </div>`;

  // Screen 14: on a phone the total and the send button stay at the bottom of the screen
  mbar.hidden = false;
  mbar.innerHTML = `
    <div class="row"><span style="font-weight:600">Estimated total</span><span class="num">${reqMoney(cart.total)}</span></div>
    <button type="button" class="btn btn-p" data-send>${sendText}</button>`;

  box.querySelectorAll('[data-step]').forEach((button) => button.addEventListener('click', () =>
    changeQuantity(button.dataset.product, Number(button.dataset.qty) + Number(button.dataset.step))));
  box.querySelectorAll('[data-remove]').forEach((button) =>
    button.addEventListener('click', () => removeItem(button.dataset.remove)));
  document.getElementById('empty-cart').addEventListener('click', emptyCart);
  document.querySelectorAll('[data-send]').forEach((button) => button.addEventListener('click', submitOrder));
}

function rowHTML(item) {
  const name = escapeHtml(item.name);
  const stepButton = (step, label, symbol) => `<button type="button" aria-label="${label}" data-product="${item.productId}"
      data-qty="${item.quantity}" data-step="${step}"${step < 0 && item.quantity <= 1 ? ' disabled' : ''}>${symbol}</button>`;
  return `
    <div class="cart-row">
      <img src="${imageSrc(item.image)}" alt="" ${IMG_FALLBACK}>
      <div class="info">
        <a href="/shop/product.html?id=${encodeURIComponent(item.productId)}">${name}</a>
        <span class="muted num" style="font-size:13px">${reqMoney(item.unitPrice)} each</span>
        ${item.availabilityStatus === 'available' ? '' : '<span class="na">Unavailable: remove it to send the request</span>'}
      </div>
      <div class="qty" role="group" aria-label="Quantity of ${name}">
        ${stepButton(-1, 'Decrease', '−')}<output class="num" aria-live="polite">${item.quantity}</output>${stepButton(1, 'Increase', '+')}
      </div>
      <span class="num line-total">${reqMoney(item.lineTotal)}</span>
      <button type="button" class="btn btn-sm btn-ghost remove" data-remove="${item.productId}">Remove</button>
    </div>`;
}

// Runs one cart change, then redraws the cart (also after an error, so the page shows the real cart)
async function cartChange(action) {
  if (busy) return;
  busy = true;
  document.querySelectorAll('#cart button').forEach((b) => { b.disabled = true; });
  try {
    await action();
  } catch (err) {
    toast(err.message, 'error');
  }
  busy = false;
  loadCart();
}

function changeQuantity(productId, quantity) {
  // 400 "Quantity must be a whole number of 1 or more" is shown if it ever happens
  return cartChange(() => api.patch(`/api/cart/items/${productId}`, { quantity }));
}

function removeItem(productId) {
  return cartChange(async () => {
    await api.del(`/api/cart/items/${productId}`);
    toast('Removed from your cart');
  });
}

function emptyCart() {
  if (!confirm('Remove everything from your cart?')) return;
  cartChange(() => api.del('/api/cart'));
}

async function submitOrder() {
  if (busy) return;
  busy = true;
  document.querySelectorAll('[data-send]').forEach((b) => { b.disabled = true; });
  try {
    const order = await api.post('/api/orders');
    location.href = `/orders/my-orders.html?new=${order.id}`;
  } catch (err) {
    toast(err.message, 'error'); // e.g. 409 "No longer available: ..."
    busy = false;
    document.querySelectorAll('[data-send]').forEach((b) => { b.disabled = false; });
  }
}

main();
