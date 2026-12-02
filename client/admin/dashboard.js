// Member 1: administrator dashboard: platform overview (FR10) + manage vitrines (FR1)
async function load() {
  try {
    const [dashboard, users] = await Promise.all([
      api.get('/api/admin/dashboard'),
      api.get('/api/admin/users'),
    ]);
    const c = dashboard.counts;

    document.getElementById('stats').innerHTML = [
      statHTML(c.users, 'Users', `${plural(c.customers, 'customer')}, ${plural(c.sellers, 'seller')}`),
      statHTML(c.vitrines, 'Vitrines', `${c.activeVitrines} active`),
      statHTML(c.products, 'Products and services', `in ${plural(c.categories, 'category', 'categories')}`),
      statHTML(c.orders, 'Orders', `${dashboard.ordersByStatus.pending} waiting for a seller`),
      statHTML(money(dashboard.completedOrdersValue), 'Completed orders value'),
    ].join('');

    document.getElementById('status-bars').innerHTML = statusBarsHTML(dashboard.ordersByStatus);

    document.getElementById('vitrines').innerHTML = `
      <table>
        <thead><tr><th>Vitrine</th><th>Seller</th><th>Status</th><th class="num">Products</th><th class="num">Orders</th><th></th></tr></thead>
        <tbody>${dashboard.vitrines.map((v) => {
          const safeStatus = escapeHtml(v.status);
          return `
          <tr>
            <td>${escapeHtml(v.name)}</td>
            <td>${escapeHtml(v.sellerName)}</td>
            <td><span class="badge ${safeStatus}">${safeStatus}</span></td>
            <td class="num">${v.productCount}</td>
            <td class="num">${v.orderCount}</td>
            <td>${v.status === 'active'
              ? `<button type="button" class="btn small danger" data-vitrine="${escapeHtml(v.id)}" data-status="inactive">Deactivate</button>`
              : `<button type="button" class="btn small secondary" data-vitrine="${escapeHtml(v.id)}" data-status="active">Activate</button>`}</td>
          </tr>`;
        }).join('')}</tbody>
      </table>`;

    document.getElementById('users').innerHTML = `
      <table>
        <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead>
        <tbody>${users.map((u) => `
          <tr>
            <td>${escapeHtml(u.name)}</td>
            <td>${escapeHtml(u.email)}</td>
            <td><span class="badge">${escapeHtml(u.role)}</span></td>
            <td>${formatDate(u.createdAt)}</td>
          </tr>`).join('')}</tbody>
      </table>`;
  } catch (err) {
    toast(err.message || 'Could not load admin dashboard', 'error');
  }
}

// Activate / Deactivate buttons in the Vitrines table (one listener for every row)
async function onVitrineButton(event) {
  const button = event.target.closest('button[data-vitrine]');
  if (!button) return;
  button.disabled = true;
  try {
    const vitrine = await api.patch(`/api/admin/vitrines/${button.dataset.vitrine}/status`, { status: button.dataset.status });
    toast(`${vitrine.name} is now ${vitrine.status}`);
    await load();
  } catch (err) {
    toast(err.message || 'Could not change the vitrine', 'error');
    button.disabled = false;
  }
}

async function main() {
  const user = await initPage('admin');
  if (!user) return;
  document.getElementById('vitrines').addEventListener('click', (event) => { void onVitrineButton(event); });
  await load();
}

void main();
