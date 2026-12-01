// Member 1: administrator dashboard, platform overview (FR10)
async function main() {
  const user = await initPage('admin');
  if (!user) return;

  const [dashboard, users] = await Promise.all([api.get('/api/admin/dashboard'), api.get('/api/admin/users')]);
  const c = dashboard.counts;

  document.getElementById('stats').innerHTML = [
    statHTML(c.users, 'Users', `${plural(c.customers, 'customer')}, ${plural(c.sellers, 'seller')}`),
    statHTML(c.vitrines, 'Vitrines', `${c.active_vitrines} active`),
    statHTML(c.products, 'Products and services', `in ${plural(c.categories, 'category', 'categories')}`),
    statHTML(c.orders, 'Orders', `${dashboard.orders_by_status.pending} waiting for a seller`),
    statHTML(money(dashboard.completed_orders_value), 'Completed orders value'),
  ].join('');

  document.getElementById('status-bars').innerHTML = statusBarsHTML(dashboard.orders_by_status);

  document.getElementById('vitrines').innerHTML = `
    <table>
      <thead><tr><th>Vitrine</th><th>Seller</th><th>Status</th><th class="num">Products</th><th class="num">Orders</th></tr></thead>
      <tbody>${dashboard.vitrines.map((v) => `
        <tr>
          <td>${escapeHtml(v.name)}</td>
          <td>${escapeHtml(v.seller_name)}</td>
          <td><span class="badge ${v.status}">${v.status}</span></td>
          <td class="num">${v.product_count}</td>
          <td class="num">${v.order_count}</td>
        </tr>`).join('')}</tbody>
    </table>`;

  document.getElementById('users').innerHTML = `
    <table>
      <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Joined</th></tr></thead>
      <tbody>${users.map((u) => `
        <tr>
          <td>${escapeHtml(u.name)}</td>
          <td>${escapeHtml(u.email)}</td>
          <td><span class="badge">${u.role}</span></td>
          <td>${formatDate(u.created_at)}</td>
        </tr>`).join('')}</tbody>
    </table>`;
}

main();
