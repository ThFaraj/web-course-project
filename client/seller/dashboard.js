// Member 2: screen 21, seller dashboard with the vitrine's statistics (FR10).
// ONE request (GET /api/seller/dashboard) brings every number on this page.
// "Requests" = orders. Opening or updating a request happens on Member 4's page (/orders/incoming.html).
const REQUESTS_PAGE = '/orders/incoming.html';
const BAR_COLOR = { pending: '#D99A2B', accepted: '#4A7CC4', ready: '#2F8F87', completed: '#1F6A4F' };

async function main() {
  const ctx = await initSellerPage('dashboard');
  if (!ctx) return;

  const hour = new Date().getHours();
  const part = hour < 12 ? 'morning' : hour < 17 ? 'afternoon' : 'evening';
  document.getElementById('greeting').textContent = `Good ${part}, ${ctx.user.name.split(' ')[0]}`;
  document.getElementById('today').textContent = new Date()
    .toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const d = await api.get('/api/seller/dashboard');
  document.getElementById('dashboard').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:24px">
      ${d.counts.products === 0 ? nextStepsHTML(d) : ''}
      <div class="r-split2" style="display:grid;grid-template-columns:minmax(0,1.2fr) minmax(0,1fr);gap:20px">
        ${pendingCardHTML(d)}
        ${statusCardHTML(d)}
      </div>
      <div class="r-g3" style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:20px">
        ${statCardHTML('Products', d.counts.products, '/seller/products.html')}
        ${statCardHTML('Categories', d.counts.categories, '/seller/categories.html')}
        ${statCardHTML('Requests, all time', d.counts.orders, REQUESTS_PAGE)}
      </div>
      ${recentHTML(d.recentOrders)}
    </div>`;
}

// Shown to a brand-new vitrine: what to do first
function nextStepsHTML(d) {
  const step = d.counts.categories === 0
    ? '<a class="btn btn-p" href="/seller/categories.html">Add your first category</a>'
    : '<a class="btn btn-p" href="/seller/product-form.html">Add your first product</a>';
  return `<section class="card" style="padding:24px;display:flex;justify-content:space-between;gap:16px;align-items:center;flex-wrap:wrap">
    <div><h2 style="font-size:20px;font-weight:700">Your vitrine is ready</h2>
      <p class="muted">Next: add a category, then a product. Customers will see them right away.</p></div>${step}</section>`;
}

// The green card: how many requests wait for the seller, and the newest three
function pendingCardHTML(d) {
  const n = d.ordersByStatus.pending;
  const list = d.pendingOrders.map((o) => `
    <li class="r-wrap"><span><a href="${REQUESTS_PAGE}" style="font-weight:600" class="num">#${shortId(o.id)}</a>
      · ${escapeHtml(o.customerName)} · <span class="num">${sar(o.totalAmount)}</span></span>
      <span class="muted">${whenText(o.orderDate)}</span></li>`).join('');
  return `<section class="card pending-card" aria-labelledby="pending-title">
    <div class="r-wrap" style="display:flex;justify-content:space-between;gap:16px;align-items:flex-start">
      <h2 id="pending-title" style="font-size:20px;font-weight:700"><span class="num">${n}</span> pending ${n === 1 ? 'request' : 'requests'}</h2>
      ${n ? `<a class="btn btn-p" href="${REQUESTS_PAGE}">Review pending requests</a>` : ''}
    </div>
    ${n ? `<ul class="pending-list">${list}</ul>` : '<p class="muted">Nothing is waiting for you. New requests appear here.</p>'}
  </section>`;
}

// One bar per status; the longest bar = the biggest count
function statusCardHTML(d) {
  const byStatus = d.ordersByStatus;
  const max = Math.max(1, ...Object.values(byStatus));
  const rows = Object.entries(byStatus).map(([status, n]) => `
    <div class="status-row" title="${plural(n, 'request')} ${status}">
      <span style="text-transform:capitalize">${status}</span>
      <div class="status-track"><div class="status-fill" style="background:${BAR_COLOR[status]};width:${(n / max) * 100}%"></div></div>
      <span class="num" style="text-align:right;font-weight:600">${n}</span>
    </div>`).join('');
  return `<section class="card" aria-labelledby="status-title" style="padding:24px;display:flex;flex-direction:column;gap:14px">
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <h2 id="status-title" style="font-size:15px;font-weight:600">Requests by status</h2>
      <span class="muted num" style="font-size:13px">${d.counts.orders} total</span></div>
    ${rows}
    <p class="hint">Completed requests are worth ${sar(d.completedOrdersValue)}. Customers saved your products ${plural(d.counts.favorites, 'time')}.</p>
  </section>`;
}

function statCardHTML(label, value, href) {
  return `<a class="card pcard stat-card" href="${href}"><span class="muted" style="font-size:13px">${label}</span>
    <span class="num value">${value}</span></a>`;
}

function recentHTML(orders) {
  const rows = orders.map((o) => `
    <tr>
      <td class="num" style="font-weight:600"><a href="${REQUESTS_PAGE}">#${shortId(o.id)}</a></td>
      <td data-label="Customer">${escapeHtml(o.customerName)}</td>
      <td data-label="Sent" class="muted">${whenText(o.orderDate)}</td>
      <td data-label="Items" class="num">${o.itemCount}</td>
      <td>${statusBadge(o.status)}</td>
      <td data-label="Estimated total" class="num" style="text-align:right;font-weight:600">${sar(o.totalAmount)}</td>
      <td style="text-align:right"><a href="${REQUESTS_PAGE}" style="font-weight:600;color:#1F6A4F">Open</a></td>
    </tr>`).join('');
  return `<section aria-labelledby="recent-title" style="display:flex;flex-direction:column;gap:12px">
    <div style="display:flex;justify-content:space-between;align-items:baseline">
      <h2 id="recent-title" style="font-size:15px;font-weight:600">Recent requests</h2>
      <a href="${REQUESTS_PAGE}" style="font-size:15px;font-weight:600;color:#1F6A4F">View all requests</a></div>
    ${orders.length ? `<div class="card hs r-tbl" style="overflow-x:auto"><table>
      <thead><tr><th scope="col">Request</th><th scope="col">Customer</th><th scope="col">Sent</th><th scope="col">Items</th>
        <th scope="col">Status</th><th scope="col" style="text-align:right">Estimated total</th><th scope="col"><span class="sr">Actions</span></th></tr></thead>
      <tbody>${rows}</tbody></table></div>`
    : '<p class="card muted" style="padding:20px">No requests yet.</p>'}
  </section>`;
}

void main();
