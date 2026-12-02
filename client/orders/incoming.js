// Member 4: the seller's incoming orders; move each order ONE step forward (FR9)
const NEXT_STATUS = { pending: 'accepted', accepted: 'ready', ready: 'completed' };
const ACTION_TEXT = { accepted: 'Accept order', ready: 'Mark as ready', completed: 'Mark as completed' };
let currentFilter = '';

async function main() {
  const user = await initPage('seller');
  if (!user) return;

  document.querySelectorAll('[data-filter]').forEach((tab) => tab.addEventListener('click', () => {
    currentFilter = tab.dataset.filter;
    document.querySelectorAll('[data-filter]').forEach((t) => {
      t.classList.toggle('active', t === tab);
      t.setAttribute('aria-pressed', String(t === tab));
    });
    load();
  }));
  load();
}

async function load() {
  const box = document.getElementById('orders');
  let orders;
  try {
    orders = await api.get(`/api/orders/incoming${currentFilter ? `?status=${currentFilter}` : ''}`);
  } catch (err) {
    box.innerHTML = noVitrineHTML(err);
    return;
  }
  if (!orders.length) {
    box.innerHTML = `<p class="empty">No ${currentFilter ? `${currentFilter} ` : ''}orders right now.</p>`;
    return;
  }

  box.innerHTML = orders.map((order) => {
    const next = NEXT_STATUS[order.status];
    const action = next
      ? `<button type="button" class="btn small" data-order="${order.id}" data-next="${next}">${ACTION_TEXT[next]}</button>`
      : '<span class="muted small">Finished</span>';
    return orderCardHTML(order, { forSeller: true, actionHTML: action });
  }).join('');

  box.querySelectorAll('[data-next]').forEach((button) => button.addEventListener('click', () => moveForward(button)));
}

async function moveForward(button) {
  button.disabled = true;
  try {
    await api.patch(`/api/orders/${button.dataset.order}/status`, { status: button.dataset.next });
    toast(`Order #${shortId(button.dataset.order)} is now ${button.dataset.next}`);
  } catch (err) {
    toast(err.message, 'error'); // 409 if the step is not allowed
  }
  load();
}

main();
