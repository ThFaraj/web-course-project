// Member 4: screen 10, one of my requests with the 4-step tracker (FR9).
// There is no "get one order" route, so the page reads my list (GET /api/orders/my) and picks the id in the URL.
// The pickup/contact box reads the public vitrine page data (GET /api/vitrines/:id, Member 3).
async function main() {
  const user = await initPage('customer');
  if (!user) return;

  const id = getParam('id');
  document.getElementById('crumb-no').textContent = id ? reqNo(id) : '';
  const box = document.getElementById('request');
  let orders;
  try {
    orders = await api.get('/api/orders/my');
  } catch (err) {
    box.innerHTML = `<div class="card empty-box"><p>${escapeHtml(err.message)}</p></div>`;
    return;
  }
  const order = orders.find((o) => o.id === id);
  if (!order) {
    box.innerHTML = `<div class="card empty-box"><p>This request was not found.</p>
      <a class="btn" href="/orders/my-orders.html">Back to my requests</a></div>`;
    return;
  }

  // No id = the vitrine is closed or removed: show its name only, and no "Visit" button
  let vitrine = { id: null, name: order.vitrineName };
  try {
    vitrine = await api.get(`/api/vitrines/${encodeURIComponent(order.vitrineId)}`);
  } catch { /* 404: the vitrine is no longer open */ }

  render(order, vitrine);
}

function render(order, vitrine) {
  const shop = escapeHtml(order.vitrineName || vitrine.name);
  const headline = {
    pending: `Waiting for ${shop} to accept`,
    accepted: `${shop} accepted your request`,
    ready: `Ready for pickup at ${shop}`,
    completed: 'Picked up, request completed',
  }[order.status];
  const sent = new Date(order.orderDate);
  const notes = {
    pending: `Sent ${sent.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}, ${
      sent.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`,
    accepted: 'Shop confirms',
    ready: 'Ready for pickup',
    completed: 'Picked up',
  };
  const visit = vitrine.id ? `/shop/vitrine.html?id=${encodeURIComponent(vitrine.id)}` : '';

  document.title = `Request ${reqNo(order.id)} – Vitrine`;
  document.getElementById('request').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:20px">
      <section class="card req-head r-pad" aria-labelledby="req-title">
        <div class="req-top r-wrap">
          <div>
            <span class="muted">Request ${reqNo(order.id)} · sent to ${shop} on ${reqDate(order.orderDate)}</span>
            <h1 id="req-title" class="req-title">${headline} ${reqBadge(order.status)}</h1>
          </div>
        </div>
        ${reqTrackerHTML(order.status, notes)}
      </section>
      <div class="req-split">
        ${reqItemsHTML(order, 'Prices are saved from when you sent the request.')}
        <aside class="card req-aside" aria-label="Pickup and contact">
          <div style="display:flex;gap:12px;align-items:center">${reqLogoHTML(vitrine, 44)}
            <div style="display:flex;flex-direction:column"><span style="font-weight:600">${shop}</span>
              <span class="muted" style="font-size:13px">Pickup at the shop</span></div></div>
          <dl><dt>Contact</dt><dd>${vitrine.contactInfo ? escapeHtml(vitrine.contactInfo) : '<span class="muted">Not given</span>'}</dd></dl>
          <p class="muted" style="font-size:13px">No online payment: arrange payment and pickup with the shop.</p>
          ${visit ? `<a class="btn" href="${visit}">Visit ${shop}</a>`
            : '<p class="muted" style="font-size:13px">This vitrine is no longer open on Vitrine.</p>'}
        </aside>
      </div>
    </div>`;
}

void main();
