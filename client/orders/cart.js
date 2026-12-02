// Member 4: view the cart, change quantities, remove items, see the estimated total,
// and submit the cart as an order (FR8, FR9). A cart holds products from ONE vitrine only.
async function main() {
  const user = await initPage('customer');
  if (!user) return;
  loadCart();
}

async function loadCart() {
  const box = document.getElementById('cart');
  const note = document.getElementById('cart-vitrine');
  const cart = await api.get('/api/cart');

  if (cart.items.length === 0) {
    note.textContent = '';
    box.innerHTML = `<div class="panel empty"><p>Your cart is empty.</p>
                     <a class="btn" href="/shop/search.html">Browse products</a></div>`;
    return;
  }

  note.innerHTML = `Ordering from <a href="/shop/vitrine.html?id=${cart.vitrine.id}">${escapeHtml(cart.vitrine.name)}</a>.
                    A cart holds products from one vitrine only.`;
  box.innerHTML = `
    <div class="panel">
      <div class="table-wrap">
        <table>
          <thead><tr><th>Product</th><th class="num">Price</th><th>Quantity</th><th class="num">Line total</th><th><span class="visually-hidden">Remove</span></th></tr></thead>
          <tbody>${cart.items.map(rowHTML).join('')}</tbody>
        </table>
      </div>
      <div class="cart-summary">
        <p class="total">Estimated total <strong class="price">${money(cart.total)}</strong></p>
        <p class="muted small">No online payment: the seller accepts your order, then you arrange payment and pickup with them.</p>
        <div class="row">
          <button type="button" class="btn secondary" id="empty-cart">Empty cart</button>
          <button type="button" class="btn" id="submit-order">Submit order</button>
        </div>
      </div>
    </div>`;

  box.querySelectorAll('[data-qty]').forEach((input) =>
    input.addEventListener('change', () => changeQuantity(input.dataset.qty, input.value)));
  box.querySelectorAll('[data-remove]').forEach((button) =>
    button.addEventListener('click', () => removeItem(button.dataset.remove)));
  document.getElementById('empty-cart').addEventListener('click', emptyCart);
  document.getElementById('submit-order').addEventListener('click', submitOrder);
}

function rowHTML(item) {
  return `
    <tr>
      <td><div class="row nowrap">
        <img class="thumb" src="${imageSrc(item.image)}" alt="" ${IMG_FALLBACK}>
        <span><a href="/shop/product.html?id=${item.productId}">${escapeHtml(item.name)}</a>
        ${item.availabilityStatus === 'available' ? '' : '<br><span class="badge unavailable">unavailable</span>'}</span>
      </div></td>
      <td class="num">${money(item.unitPrice)}</td>
      <td><input class="qty" type="number" min="1" step="1" value="${item.quantity}" data-qty="${item.productId}"
                 aria-label="Quantity of ${escapeHtml(item.name)}"></td>
      <td class="num">${money(item.lineTotal)}</td>
      <td class="actions-cell"><button type="button" class="btn small danger" data-remove="${item.productId}">Remove</button></td>
    </tr>`;
}

async function changeQuantity(productId, value) {
  try {
    await api.patch(`/api/cart/items/${productId}`, { quantity: Number(value) });
  } catch (err) {
    toast(err.message, 'error'); // 400 "Quantity must be a whole number of 1 or more"
  }
  loadCart();
}

async function removeItem(productId) {
  try {
    await api.del(`/api/cart/items/${productId}`);
    toast('Removed from your cart');
  } catch (err) {
    toast(err.message, 'error');
  }
  loadCart();
}

async function emptyCart() {
  if (!confirm('Remove everything from your cart?')) return;
  await api.del('/api/cart');
  loadCart();
}

async function submitOrder() {
  try {
    const order = await api.post('/api/orders');
    location.href = `/orders/my-orders.html?new=${order.id}`;
  } catch (err) {
    toast(err.message, 'error'); // e.g. 409 "No longer available: ..."
  }
}

main();
