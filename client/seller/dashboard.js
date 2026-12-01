// Member 2: seller dashboard with the vitrine's statistics (FR10)
async function main() {
  const user = await initPage('seller');
  if (!user) return;

  const box = document.getElementById('dashboard');
  let d;
  try {
    d = await api.get('/api/seller/dashboard');
  } catch (err) {
    document.getElementById('subtitle').textContent = `Welcome, ${user.name}.`;
    box.innerHTML = noVitrineHTML(err); // 404 NO_VITRINE: the seller has not created a vitrine yet
    return;
  }

  document.getElementById('title').textContent = d.vitrine.name;
  document.getElementById('subtitle').innerHTML =
    `Your vitrine is <span class="badge ${d.vitrine.status}">${d.vitrine.status}</span>`;

  box.innerHTML = `
    <div class="stats">
      ${statHTML(d.counts.products, 'Products and services', `${d.counts.available_products} available`)}
      ${statHTML(d.counts.categories, 'Categories')}
      ${statHTML(d.counts.orders, 'Orders received', `${d.orders_by_status.pending} waiting for you`)}
      ${statHTML(money(d.completed_orders_value), 'Completed orders value')}
      ${statHTML(d.counts.favorites, 'Saved to favorites', 'by customers')}
    </div>
    <div class="split even">
      <section class="panel">
        <h2>Orders by status</h2>
        ${statusBarsHTML(d.orders_by_status)}
        <a class="btn small secondary" href="/orders/incoming.html">Manage orders</a>
      </section>
      <section class="panel">
        <h2>Most ordered</h2>
        ${topProductsHTML(d.top_products)}
      </section>
    </div>`;
}

function topProductsHTML(items) {
  if (!items.length) return '<p class="muted">No orders yet. Your best sellers will appear here.</p>';
  return `<ol class="top-list">${items.map((item) =>
    `<li><span>${escapeHtml(item.name)} <strong>${plural(item.quantity, 'unit')}</strong></span></li>`).join('')}</ol>`;
}

main();
