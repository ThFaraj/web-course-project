// Member 4: screen 09, the customer's requests/orders with their current status (FR9).
// "View" opens screen 10 (order-details.html) with the 4-step tracker.
async function main() {
  const user = await initPage('customer');
  if (!user) return;

  const newId = getParam('new'); // set by the cart page right after sending
  if (newId) {
    document.getElementById('notice').innerHTML = `<div class="card note-ok" role="status">
      Request <a href="/orders/order-details.html?id=${encodeURIComponent(newId)}" style="font-weight:600">${reqNo(newId)}</a> sent.
      It stays pending until the vitrine accepts it.</div>`;
  }

  const box = document.getElementById('orders');
  let orders;
  try {
    orders = await api.get('/api/orders/my');
  } catch (err) {
    box.innerHTML = `<p class="empty-box">${escapeHtml(err.message)}</p>`;
    return;
  }

  if (!orders.length) {
    box.innerHTML = `<div class="empty-box"><p>No requests yet.</p><a class="btn btn-p" href="/shop/search.html">Browse products</a></div>`;
    return;
  }

  box.innerHTML = `
    <table>
      <thead><tr><th scope="col">Request</th><th scope="col">Vitrine</th><th scope="col">Sent</th><th scope="col">Items</th>
        <th scope="col">Status</th><th scope="col" style="text-align:right">Estimated total</th><th scope="col"><span class="sr">Actions</span></th></tr></thead>
      <tbody>${orders.map((o) => rowHTML(o, o.id === newId)).join('')}</tbody>
    </table>`;
}

function rowHTML(order, isNew) {
  const link = `/orders/order-details.html?id=${encodeURIComponent(order.id)}`;
  return `
    <tr${isNew ? ' class="row-new"' : ''}>
      <td class="num" style="font-weight:600"><a href="${link}">${reqNo(order.id)}</a></td>
      <td data-label="Vitrine"><span class="v-name">${reqLogoHTML({ name: order.vitrineName }, 28)}${escapeHtml(order.vitrineName)}</span></td>
      <td data-label="Sent" class="muted">${reqDate(order.orderDate)}</td>
      <td data-label="Items" class="num">${reqItemCount(order)}</td>
      <td>${reqBadge(order.status)}</td>
      <td data-label="Estimated total" class="num" style="text-align:right;font-weight:600">${reqMoney(order.totalAmount)}</td>
      <td class="row-actions"><a class="link-open" href="${link}" aria-label="View request ${reqNo(order.id)}">View</a></td>
    </tr>`;
}

void main();
