// Member 4: screen 22, the seller's requests; move each request ONE step forward (FR9).
// pending -> accepted -> ready -> completed. The server refuses any other move with 409.
const STATUS_FILTERS = ['pending', 'accepted', 'ready', 'completed'];
let ctx = null;          // { user, vitrine } from the seller shell
let currentFilter = '';  // '' = all statuses

async function main() {
  ctx = await initSellerPage('requests'); // sidebar + guard (Member 2)
  if (!ctx) return;

  const fromUrl = getParam('status');
  currentFilter = STATUS_FILTERS.includes(fromUrl) ? fromUrl : '';

  document.querySelectorAll('[data-filter]').forEach((tab) => tab.addEventListener('click', (event) => {
    event.preventDefault(); // filter in place; the URL still changes so Back and reload keep the filter
    currentFilter = tab.dataset.filter;
    history.replaceState(null, '', tab.href);
    void load();
  }));
  void load();
}

function markActiveTab() {
  document.querySelectorAll('[data-filter]').forEach((tab) => {
    const on = tab.dataset.filter === currentFilter;
    tab.classList.toggle('on', on);
    if (on) tab.setAttribute('aria-current', 'page'); else tab.removeAttribute('aria-current');
  });
}

async function load() {
  markActiveTab();
  const box = document.getElementById('orders');
  const summary = document.getElementById('summary');
  let orders;
  try {
    orders = await api.get(`/api/orders/incoming${currentFilter ? `?status=${currentFilter}` : ''}`);
  } catch (err) {
    summary.textContent = '';
    box.innerHTML = `<div class="empty-box">${noVitrineHTML(err)}</div>`;
    return;
  }

  const what = currentFilter ? `${currentFilter} ` : '';
  summary.textContent = `${plural(orders.length, `${what}request`)} sent to ${ctx.vitrine.name}, newest first`;

  if (!orders.length) {
    box.innerHTML = `<p class="muted empty-box">No ${what}requests right now.</p>`;
    return;
  }

  box.innerHTML = `
    <table>
      <thead><tr><th scope="col">Request</th><th scope="col">Customer</th><th scope="col">Sent</th><th scope="col">Items</th>
        <th scope="col">Status</th><th scope="col" style="text-align:right">Estimated total</th><th scope="col"><span class="sr">Actions</span></th></tr></thead>
      <tbody>${orders.map(rowHTML).join('')}</tbody>
    </table>`;

  box.querySelectorAll('[data-next]').forEach((button) => button.addEventListener('click', () => { void moveForward(button); }));
}

function rowHTML(order) {
  const link = `/orders/incoming-details.html?id=${encodeURIComponent(order.id)}`;
  const next = REQUEST_NEXT[order.status];
  const nextButton = next
    ? `<button type="button" class="btn btn-sm" data-order="${order.id}" data-next="${next.status}">${next.text}</button>`
    : '';
  return `
    <tr>
      <td class="num" style="font-weight:600"><a href="${link}">${reqNo(order.id)}</a></td>
      <td data-label="Customer">${escapeHtml(order.customerName)}</td>
      <td data-label="Sent" class="muted">${whenText(order.orderDate)}</td>
      <td data-label="Items" class="num">${reqItemCount(order)}</td>
      <td>${reqBadge(order.status)}</td>
      <td data-label="Estimated total" class="num" style="text-align:right;font-weight:600">${reqMoney(order.totalAmount)}</td>
      <td class="row-actions">${nextButton}<a class="link-open" href="${link}" aria-label="Open request ${reqNo(order.id)}">Open</a></td>
    </tr>`;
}

async function moveForward(button) {
  button.disabled = true;
  try {
    await api.patch(`/api/orders/${button.dataset.order}/status`, { status: button.dataset.next });
    toast(`Request ${reqNo(button.dataset.order)} is now ${button.dataset.next}`);
  } catch (err) {
    toast(err.message, 'error'); // 409 if the step is not allowed (e.g. someone else already moved it)
  }
  void load();
  void refreshSidebar();
}

// The pending count next to "Requests" in the sidebar changes after accepting a request
async function refreshSidebar() {
  try {
    ctx.vitrine = await api.get('/api/seller/vitrine');
    renderSidebar(ctx.user, ctx.vitrine, 'requests');
  } catch { /* the old count stays; not worth an error message */ }
}

void main();
