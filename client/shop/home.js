// Member 3: home page, browse all active vitrines (FR5) · design screens 03 and 11
async function main() {
  const user = await initPage(); // public page: guests are welcome
  renderShopFooter();
  if (user) document.getElementById('greeting').textContent = `${shopGreeting()}, ${user.name.split(' ')[0]}`;
  if (user && user.role === 'customer') void showWaitingCart();

  const box = document.getElementById('vitrines');
  try {
    const vitrines = await api.get('/api/vitrines');
    document.getElementById('vitrine-count').textContent = plural(vitrines.length, 'shop');
    box.innerHTML = vitrines.length
      ? vitrines.map(vitrineCardHTML).join('')
      : '<div class="card empty-box"><p>No vitrines are open yet. Come back soon.</p></div>';
  } catch (err) {
    box.innerHTML = `<div class="card empty-box"><p>${escapeHtml(err.message)}</p></div>`;
  }
}

// "Your cart from Qahwa Corner is waiting" (only when the customer's cart has items)
async function showWaitingCart() {
  try {
    const cart = await api.get('/api/cart'); // Member 4's API
    if (!cart.itemCount || !cart.vitrine) return;
    document.getElementById('cart-wait').innerHTML = `
      <section class="card cart-wait r-wrap" aria-labelledby="cart-wait-title">
        ${shopLogoHTML(cart.vitrine.name, cart.vitrine.logo, 44)}
        <div>
          <h2 id="cart-wait-title">Your cart from ${escapeHtml(cart.vitrine.name)} is waiting</h2>
          <p class="muted num" style="font-size:13px">${plural(cart.itemCount, 'item')} · Estimated total ${shopMoney(cart.total)}</p>
        </div>
        <a class="btn" href="/orders/cart.html">View cart</a>
      </section>`;
  } catch {
    // no cart card: the rest of the page still works
  }
}

void main();
