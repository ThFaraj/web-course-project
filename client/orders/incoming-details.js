// Member 4: screen 23, one request sent to my vitrine. The seller moves it ONE step forward (FR9).
// There is no "get one order" route, so the page reads the seller's list (GET /api/orders/incoming)
// and picks the request whose id is in the URL. Other vitrines' requests are never in that list.
const HEADLINE = { pending: 'New request', accepted: 'Accepted', ready: 'Ready for pickup', completed: 'Completed' };
let ctx = null;
let order = null;

// whenText() gives "Today, 2:05 PM", "Yesterday, 7:15 PM" or "28 Nov 2026".
// Inside a sentence only "today"/"yesterday" become lowercase; month names keep their capital.
const sentPhrase = (isoDate) => whenText(isoDate).replace(/^(Today|Yesterday)/, (word) => word.toLowerCase());

async function main() {
  ctx = await initSellerPage('requests');
  if (!ctx) return;

  const id = getParam('id');
  document.getElementById('crumb-no').textContent = id ? reqNo(id) : '';
  let orders;
  try {
    orders = await api.get('/api/orders/incoming');
  } catch (err) {
    document.getElementById('request').innerHTML = noVitrineHTML(err);
    return;
  }
  order = orders.find((o) => o.id === id);
  if (!order) {
    document.getElementById('request').innerHTML = `<div class="card empty-box"><p>This request was not found.</p>
      <a class="btn" href="/orders/incoming.html">Back to requests</a></div>`;
    return;
  }
  render();
}

// What the seller should do now, in one sentence
function hintText() {
  const first = escapeHtml(String(order.customerName).split(' ')[0]);
  return {
    pending: `Accept it to let ${first} know you’re preparing it.`,
    accepted: `Mark it as ready when it’s prepared for pickup.`,
    ready: `Mark it as completed when ${first} picks it up.`,
    completed: 'This request is finished.',
  }[order.status];
}

function render() {
  const next = REQUEST_NEXT[order.status];
  const current = REQUEST_STEPS.indexOf(order.status);
  // Under each step: when it was received, "Done", or which button comes next
  const notes = { pending: `Received ${sentPhrase(order.orderDate)}` };
  REQUEST_STEPS.slice(1).forEach((step, i) => {
    const index = i + 1;
    const buttonText = REQUEST_NEXT[REQUEST_STEPS[index - 1]].text;
    if (index <= current) notes[step] = 'Done';
    else notes[step] = `${index === current + 1 ? 'Next' : 'Then'}: ${buttonText}`;
  });

  document.title = `Request ${reqNo(order.id)} – Vitrine`;
  document.getElementById('request').innerHTML = `
    <div style="display:flex;flex-direction:column;gap:24px">
      <section class="card req-head r-pad" aria-labelledby="req-title">
        <div class="req-top r-wrap">
          <div>
            <span class="muted">Request ${reqNo(order.id)} from ${escapeHtml(order.customerName)} · ${sentPhrase(order.orderDate)}</span>
            <h1 id="req-title" class="req-title">${HEADLINE[order.status]} ${reqBadge(order.status)}</h1>
            <p class="muted">${hintText()}</p>
          </div>
          ${next ? `<button type="button" class="btn btn-p" id="next-step" style="height:48px">${next.text}</button>` : ''}
        </div>
        ${reqTrackerHTML(order.status, notes)}
      </section>
      <div class="req-split">
        ${reqItemsHTML(order)}
        <aside class="card req-aside" aria-label="Customer">
          <h2>Customer</h2>
          <dl>
            <dt>Name</dt><dd>${escapeHtml(order.customerName)}</dd>
            <dt>Email</dt><dd>${order.customerEmail
              ? `<a href="mailto:${escapeHtml(order.customerEmail)}">${escapeHtml(order.customerEmail)}</a>` : '—'}</dd>
            <dt>Sent</dt><dd>${reqDate(order.orderDate)}</dd>
          </dl>
        </aside>
      </div>
    </div>`;

  const button = document.getElementById('next-step');
  if (button) button.addEventListener('click', () => { void moveForward(button, next.status); });
}

async function moveForward(button, status) {
  button.disabled = true;
  try {
    const updated = await api.patch(`/api/orders/${order.id}/status`, { status });
    order = { ...order, ...updated }; // the answer has no customer name/email, so keep them
    toast(`Request ${reqNo(order.id)} is now ${order.status}`);
    render();
  } catch (err) {
    toast(err.message, 'error'); // 409: not the next step (for example, already moved in another tab)
    button.disabled = false;
  }
  try { // the pending count in the sidebar
    ctx.vitrine = await api.get('/api/seller/vitrine');
    renderSidebar(ctx.user, ctx.vitrine, 'requests');
  } catch { /* keep the old count */ }
}

void main();
