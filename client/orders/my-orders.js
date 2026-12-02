// Member 4: the customer's orders with their current status (FR9)
async function main() {
  const user = await initPage('customer');
  if (!user) return;

  const newId = getParam('new'); // set by the cart page right after submitting
  if (newId) {
    document.getElementById('notice').innerHTML =
      `<div class="notice">Order #${shortId(newId)} submitted. It stays pending until the seller accepts it.</div>`;
  }

  const orders = await api.get('/api/orders/my');
  document.getElementById('orders').innerHTML = orders.length
    ? orders.map((o) => orderCardHTML(o, { highlight: o.id === newId })).join('')
    : `<div class="panel empty"><p>No orders yet.</p><a class="btn" href="/shop/search.html">Browse products</a></div>`;
}

main();
