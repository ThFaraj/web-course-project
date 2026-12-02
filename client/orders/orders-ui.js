// Member 4: small pieces shared by the cart and request pages (customer and seller).
// Load after /js/api.js and /js/layout.js. Names start with "req" so they never clash with
// Member 2's helpers in seller-layout.js, which is loaded on the same seller pages.

const REQUEST_STEPS = ['pending', 'accepted', 'ready', 'completed'];

// The seller's one allowed next step, and the text of its button (the server refuses anything else with 409)
const REQUEST_NEXT = {
  pending: { status: 'accepted', text: 'Accept request' },
  accepted: { status: 'ready', text: 'Mark as ready' },
  ready: { status: 'completed', text: 'Mark as completed' },
};

const REQUEST_STATUS_CLASS = { pending: 'st-pend', accepted: 'st-acc', ready: 'st-ready', completed: 'st-done' };

// "#3FA9C2": the last 6 characters of the MongoDB id
const reqNo = (id) => `#${shortId(id).toUpperCase()}`;

// "SAR 120.00"  (the design's money format)
const reqMoney = (amount) => `SAR ${(Number(amount) || 0).toFixed(2)}`;

// Coloured status tag: Pending / Accepted / Ready / Completed
const reqBadge = (status) => `<span class="st ${REQUEST_STATUS_CLASS[status] || 'st-off'}">${escapeHtml(status[0].toUpperCase() + status.slice(1))}</span>`;

// "1 Dec 2026, 1:12 PM"  (dates arrive as ISO text)
function reqDate(isoDate) {
  const date = new Date(isoDate);
  return `${date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}, ${
    date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

// Number of pieces in a request (2 boxes + 1 envelope = 3 items, like the design)
const reqItemCount = (order) => order.items.reduce((sum, item) => sum + item.quantity, 0);

// A vitrine's logo, or its initials in a coloured square when it has none
function reqLogoHTML(vitrine, size = 28) {
  const name = vitrine?.name || '';
  if (vitrine?.logo) {
    return `<img class="v-logo" src="${escapeHtml(vitrine.logo)}" alt="${escapeHtml(name)} logo" width="${size}" height="${size}"
                 style="width:${size}px;height:${size}px" ${IMG_FALLBACK}>`;
  }
  const initials = name.split(/\s+/).filter(Boolean).slice(0, 2).map((word) => word[0]).join('').toLowerCase() || '?';
  return `<span class="v-logo" role="img" aria-label="${escapeHtml(name)} logo"
                style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.46)}px">${escapeHtml(initials)}</span>`;
}

// The 4-step tracker. notes = { pending: 'Sent 1 Dec, 1:12 PM', accepted: 'Shop confirms', ... }
function reqTrackerHTML(status, notes = {}) {
  const current = REQUEST_STEPS.indexOf(status);
  return `<ol class="trk" aria-label="Request progress">${REQUEST_STEPS.map((step, i) => {
    const state = i < current ? 'done' : i === current ? 'current' : '';
    const label = step[0].toUpperCase() + step.slice(1);
    return `<li class="${state}"${i === current ? ' aria-current="step"' : ''}>
        <div class="bar"><span class="dot">${i < current ? '✓' : i + 1}</span>${i < REQUEST_STEPS.length - 1 ? '<span class="line" aria-hidden="true"></span>' : ''}</div>
        <span class="label">${label}${i < current ? '<span class="sr"> (done)</span>' : ''}</span>
        <span class="muted trk-sub" style="font-size:13px">${escapeHtml(notes[step] || '')}</span>
      </li>`;
  }).join('')}</ol>`;
}

// The "Items" card: product, price when sent, quantity, line total, then the estimated total
function reqItemsHTML(order, note = '') {
  return `
    <section class="card hs r-tbl" aria-labelledby="items-title" style="overflow-x:auto">
      <h2 id="items-title" class="items-title">Items</h2>
      <table>
        <thead><tr><th scope="col">Product</th><th scope="col">Price when sent</th><th scope="col">Qty</th>
          <th scope="col" style="text-align:right">Line total</th></tr></thead>
        <tbody>${order.items.map((item) => `
          <tr>
            <td><span style="display:inline-flex;align-items:center;gap:12px">
              <img src="${imageSrc(item.image)}" alt="" ${IMG_FALLBACK} style="width:44px;height:44px;flex:0 0 44px;border-radius:6px;object-fit:cover;background:#F1F2F4">
              <a href="/shop/product.html?id=${encodeURIComponent(item.productId)}">${escapeHtml(item.productName)}</a></span></td>
            <td data-label="Price when sent" class="num">${reqMoney(item.unitPrice)}</td>
            <td data-label="Qty" class="num">${item.quantity}</td>
            <td data-label="Line total" class="num" style="text-align:right;font-weight:600">${reqMoney(item.unitPrice * item.quantity)}</td>
          </tr>`).join('')}
          <tr class="total-row"><td colspan="3">Estimated total</td>
            <td class="num" style="text-align:right">${reqMoney(order.totalAmount)}</td></tr>
        </tbody>
      </table>
      ${note ? `<p class="muted items-note">${escapeHtml(note)}</p>` : ''}
    </section>`;
}
