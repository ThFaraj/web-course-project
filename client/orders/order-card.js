// Member 4: order card shared by "My orders" (customer) and "Orders" (seller).
const ORDER_STEPS = ['pending', 'accepted', 'ready', 'completed'];

function orderCardHTML(order, { forSeller = false, actionHTML = '', highlight = false } = {}) {
  const who = forSeller
    ? `${escapeHtml(order.customer_name)}, <a href="mailto:${escapeHtml(order.customer_email)}">${escapeHtml(order.customer_email)}</a>`
    : `<a href="/shop/vitrine.html?id=${order.vitrine_id}">${escapeHtml(order.vitrine_name)}</a>`;

  return `
    <article class="order${highlight ? ' highlight' : ''}" id="order-${order.id}">
      <header class="order-head">
        <div>
          <h3>Order #${order.id}</h3>
          <p class="muted small">${who}<br>${formatDate(order.created_at)}</p>
        </div>
        <span class="badge ${order.status}">${order.status}</span>
      </header>
      ${stepsHTML(order.status)}
      <ul class="order-items">${order.items.map((i) => `
        <li><span>${i.quantity} × ${escapeHtml(i.product_name)}</span><span class="price">${money(i.unit_price * i.quantity)}</span></li>`).join('')}
      </ul>
      <footer class="order-foot">
        <span>Total <strong class="price">${money(order.total)}</strong></span>
        ${actionHTML}
      </footer>
    </article>`;
}

// pending → accepted → ready → completed, with the current step highlighted
function stepsHTML(status) {
  const current = ORDER_STEPS.indexOf(status);
  return `<ol class="steps" aria-label="Order progress">${ORDER_STEPS.map((step, i) => {
    const state = i < current ? 'done' : i === current ? 'current' : '';
    return `<li class="${state}"${i === current ? ' aria-current="step"' : ''}>${step}</li>`;
  }).join('')}</ol>`;
}
