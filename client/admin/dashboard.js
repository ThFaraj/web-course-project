// Member 1: administrator dashboard, platform overview (FR10)
async function main() {
  const user = await initPage('admin');
  if (!user) return;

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
        <thead><tr><th>Vitrine</th><th>Seller</th><th>Status</th><th class="num">Products</th><th class="num">Orders</th></tr></thead>
        <tbody>${dashboard.vitrines.map((v) => {
          const safeStatus = escapeHtml(v.status);
          return `
          <tr>
            <td>${escapeHtml(v.name)}</td>
            <td>${escapeHtml(v.sellerName)}</td>
            <td><span class="badge ${safeStatus}">${safeStatus}</span></td>
            <td class="num">${v.productCount}</td>
            <td class="num">${v.orderCount}</td>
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

void main();
