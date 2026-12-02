// Integration check: walks through the whole demo flow on the REST API and checks every status code.
// 1) start the server:  npm start      2) in a second terminal:  npm run check
// It creates its own test accounts and a test vitrine. Run `npm run seed` afterwards for clean demo data.
const BASE = process.env.BASE_URL || 'http://localhost:3000';

// A tiny "browser": it remembers its own session cookie
class Client {
  constructor() { this.cookie = ''; }

  async call(method, path, body) {
    const res = await fetch(BASE + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(this.cookie ? { Cookie: this.cookie } : {}) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const cookies = res.headers.getSetCookie();
    if (cookies.length) this.cookie = cookies.map((c) => c.split(';')[0]).join('; ');
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch { data = text; }
    return { status: res.status, data };
  }
}

let passed = 0;
let failed = 0;

async function expect(label, request, expectedStatus) {
  const { status, data } = await request;
  if (status === expectedStatus) {
    passed++;
    console.log(`  ok    ${status}  ${label}`);
  } else {
    failed++;
    console.log(`  FAIL  ${status}  ${label} (expected ${expectedStatus})`, data);
  }
  return data;
}

function check(label, condition) {
  if (condition) { passed++; console.log(`  ok         ${label}`); }
  else { failed++; console.log(`  FAIL       ${label}`); }
}

async function main() {
  try {
    await fetch(BASE + '/api/auth/me');
  } catch {
    console.error(`Cannot reach ${BASE}. Start the server first: npm start`);
    process.exit(1);
  }

  const stamp = Date.now();
  const guest = new Client();
  const seller = new Client();
  const customer = new Client();
  const admin = new Client();
  const otherSeller = new Client();

  console.log('\nMember 1: accounts, roles, admin');
  await expect('guest calls a seller route', guest.call('GET', '/api/seller/products'), 401);
  await expect('register with a short password', guest.call('POST', '/api/auth/register',
    { name: 'Short', email: `short${stamp}@test.example`, password: '123', role: 'customer' }), 400);
  await expect('register as admin is refused', guest.call('POST', '/api/auth/register',
    { name: 'Nope', email: `nope${stamp}@test.example`, password: 'secret123', role: 'admin' }), 400);
  await expect('register with a badly formed email', guest.call('POST', '/api/auth/register',
    { name: 'Bad', email: 'not-an-email', password: 'secret123', role: 'customer' }), 400);
  await expect('register a seller', seller.call('POST', '/api/auth/register',
    { name: 'Test Seller', email: `seller${stamp}@test.example`, password: 'secret123', role: 'seller' }), 201);
  await expect('register the same email again', guest.call('POST', '/api/auth/register',
    { name: 'Again', email: `seller${stamp}@test.example`, password: 'secret123', role: 'seller' }), 409);
  await expect('register a customer', customer.call('POST', '/api/auth/register',
    { name: 'Test Customer', email: `customer${stamp}@test.example`, password: 'secret123', role: 'customer' }), 201);
  await expect('login with a wrong password', guest.call('POST', '/api/auth/login',
    { email: 'admin@vitrine.com', password: 'wrong' }), 401);
  await expect('admin logs in', admin.call('POST', '/api/auth/login', { email: 'admin@vitrine.com', password: 'admin123' }), 200);
  await expect('another seller logs in', otherSeller.call('POST', '/api/auth/login', { email: 'sara@vitrine.com', password: 'seller123' }), 200);
  const me = await expect('who am I', customer.call('GET', '/api/auth/me'), 200);
  check('the session knows the role', me && me.user && me.user.role === 'customer');
  await expect('customer opens the admin dashboard', customer.call('GET', '/api/admin/dashboard'), 403);

  // ids that belong to ANOTHER vitrine (Qahwa Corner), to prove a seller cannot touch them
  const someProducts = (await guest.call('GET', '/api/products?q=Yirgacheffe')).data;
  const otherProductId = someProducts[0].id;
  const otherCategoryId = someProducts[0].categoryId;

  console.log('\nMember 2: seller studio');
  await expect('dashboard before the vitrine exists', seller.call('GET', '/api/seller/dashboard'), 404);
  await expect('vitrine without a name', seller.call('POST', '/api/seller/vitrine', { name: ' ' }), 400);
  const vitrine = await expect('create my vitrine', seller.call('POST', '/api/seller/vitrine', {
    name: `Test Vitrine ${stamp}`, description: 'Created by api-check', contactInfo: '050 000 0009, test@vitrine.example',
    status: 'active',
  }), 201);
  await expect('a second vitrine is refused', seller.call('POST', '/api/seller/vitrine', { name: 'Another one' }), 409);
  await expect('update my vitrine', seller.call('PUT', '/api/seller/vitrine', { ...vitrine, description: 'Updated' }), 200);
  const category = await expect('create a category', seller.call('POST', '/api/seller/categories', { name: 'Snacks' }), 201);
  await expect('duplicate category name', seller.call('POST', '/api/seller/categories', { name: 'snacks' }), 409);
  await expect('rename the category', seller.call('PUT', `/api/seller/categories/${category.id}`, { name: 'Healthy snacks' }), 200);
  await expect('product with a negative price', seller.call('POST', '/api/seller/products',
    { name: 'Bad', price: -5, categoryId: category.id }), 400);
  await expect('product in another vitrine\'s category', seller.call('POST', '/api/seller/products',
    { name: 'Bad', price: 5, categoryId: otherCategoryId }), 400);
  const p1 = await expect('create product 1', seller.call('POST', '/api/seller/products',
    { name: 'Granola bar', description: 'Oats and honey', price: 12.5, categoryId: category.id, availabilityStatus: 'available' }), 201);
  const p2 = await expect('create product 2', seller.call('POST', '/api/seller/products',
    { name: 'Trail mix', price: 20, categoryId: category.id }), 201);
  const p3 = await expect('create product 3', seller.call('POST', '/api/seller/products',
    { name: 'Temporary', price: 1, categoryId: category.id }), 201);
  await expect('update product 2', seller.call('PUT', `/api/seller/products/${p2.id}`, { ...p2, price: 18 }), 200);
  await expect('delete product 3', seller.call('DELETE', `/api/seller/products/${p3.id}`), 204);
  await expect('a badly formed id is just "not found"', seller.call('GET', '/api/seller/products/abc'), 404);
  await expect('edit another vitrine\'s product', seller.call('PUT', `/api/seller/products/${otherProductId}`,
    { name: 'Hacked', price: 1, categoryId: category.id }), 404);
  await expect('delete a category that has products', seller.call('DELETE', `/api/seller/categories/${category.id}`), 409);
  await expect('customer calls a seller route', customer.call('GET', '/api/seller/products'), 403);

  console.log('\nMember 3: storefront');
  await expect('list vitrines', guest.call('GET', '/api/vitrines'), 200);
  const details = await expect('vitrine details', guest.call('GET', `/api/vitrines/${vitrine.id}`), 200);
  check('vitrine details include its categories', details && details.categories.length === 1);
  const found = await expect('search "granola"', guest.call('GET', '/api/products?q=granola'), 200);
  check('search finds the new product', Array.isArray(found) && found.some((p) => p.id === p1.id));
  const filtered = await expect('filter by vitrine + price + availability', guest.call('GET',
    `/api/products?vitrineId=${vitrine.id}&minPrice=10&maxPrice=15&availability=available`), 200);
  check('filter returns only the 12.50 product', Array.isArray(filtered) && filtered.length === 1 && filtered[0].id === p1.id);
  await expect('price filter that is not a number', guest.call('GET', '/api/products?minPrice=abc'), 400);
  await expect('product details', guest.call('GET', `/api/products/${p1.id}`), 200);
  await expect('unknown product', guest.call('GET', '/api/products/000000000000000000000000'), 404);
  await expect('save a favorite', customer.call('POST', '/api/favorites', { productId: p1.id }), 201);
  await expect('save the same favorite again', customer.call('POST', '/api/favorites', { productId: p1.id }), 200);
  const favorites = await expect('list my favorites', customer.call('GET', '/api/favorites'), 200);
  check('favorites list has the product', Array.isArray(favorites) && favorites.some((p) => p.id === p1.id));
  await expect('remove the favorite', customer.call('DELETE', `/api/favorites/${p1.id}`), 204);
  await expect('guest saves a favorite', guest.call('POST', '/api/favorites', { productId: p1.id }), 401);

  console.log('\nMember 4: cart and requests/orders');
  await expect('add product 1 (x2) to the cart', customer.call('POST', '/api/cart/items', { productId: p1.id, quantity: 2 }), 201);
  await expect('add product 2 to the cart', customer.call('POST', '/api/cart/items', { productId: p2.id }), 201);
  await expect('quantity 0 is refused', customer.call('PATCH', `/api/cart/items/${p2.id}`, { quantity: 0 }), 400);
  await expect('change product 2 quantity to 3', customer.call('PATCH', `/api/cart/items/${p2.id}`, { quantity: 3 }), 200);
  const conflict = await expect('product from ANOTHER vitrine is refused', customer.call('POST', '/api/cart/items', { productId: otherProductId }), 409);
  check('the 409 says why (code CART_OTHER_VITRINE)', conflict && conflict.code === 'CART_OTHER_VITRINE');
  await expect('remove product 2 from the cart', customer.call('DELETE', `/api/cart/items/${p2.id}`), 204);
  const cart = await expect('view the cart', customer.call('GET', '/api/cart'), 200);
  check('estimated total is 2 x 12.50 = 25', cart && cart.total === 25 && cart.vitrine.id === vitrine.id);
  const order = await expect('submit the cart as an order', customer.call('POST', '/api/orders'), 201);
  check('new order is pending and the cart is empty', order && order.status === 'pending'
    && (await customer.call('GET', '/api/cart')).data.items.length === 0);
  await expect('submit an empty cart', customer.call('POST', '/api/orders'), 400);
  await expect('my orders', customer.call('GET', '/api/orders/my'), 200);
  const incoming = await expect('seller sees pending orders', seller.call('GET', '/api/orders/incoming?status=pending'), 200);
  check('the new order is in the seller\'s list', Array.isArray(incoming) && incoming.some((o) => o.id === order.id));
  const statusUrl = `/api/orders/${order.id}/status`;
  await expect('skip from pending to completed', seller.call('PATCH', statusUrl, { status: 'completed' }), 409);
  await expect('another seller changes this order', otherSeller.call('PATCH', statusUrl, { status: 'accepted' }), 404);
  await expect('customer changes the status', customer.call('PATCH', statusUrl, { status: 'accepted' }), 403);
  await expect('pending -> accepted', seller.call('PATCH', statusUrl, { status: 'accepted' }), 200);
  await expect('accepted -> ready', seller.call('PATCH', statusUrl, { status: 'ready' }), 200);
  await expect('ready -> completed', seller.call('PATCH', statusUrl, { status: 'completed' }), 200);
  await expect('completed is final', seller.call('PATCH', statusUrl, { status: 'completed' }), 409);

  console.log('\nDashboards and logout');
  const dash = await expect('seller dashboard', seller.call('GET', '/api/seller/dashboard'), 200);
  check('seller dashboard: 2 products, 1 category, 1 completed order', dash && dash.counts.products === 2
    && dash.counts.categories === 1 && dash.ordersByStatus.completed === 1);
  await expect('delete a product that is in a past request', seller.call('DELETE', `/api/seller/products/${p1.id}`), 409);
  await expect('admin dashboard', admin.call('GET', '/api/admin/dashboard'), 200);
  await expect('admin user list', admin.call('GET', '/api/admin/users'), 200);
  const vitrineStatusUrl = `/api/admin/vitrines/${vitrine.id}/status`;
  await expect('seller cannot use the admin vitrine switch', seller.call('PATCH', vitrineStatusUrl, { status: 'inactive' }), 403);
  await expect('admin sends a wrong vitrine status', admin.call('PATCH', vitrineStatusUrl, { status: 'closed' }), 400);
  await expect('admin deactivates a vitrine', admin.call('PATCH', vitrineStatusUrl, { status: 'inactive' }), 200);
  await expect('the inactive vitrine is hidden from customers', guest.call('GET', `/api/vitrines/${vitrine.id}`), 404);
  await expect('admin activates it again', admin.call('PATCH', vitrineStatusUrl, { status: 'active' }), 200);
  await expect('logout', customer.call('POST', '/api/auth/logout'), 204);
  await expect('after logout the cart needs a login', customer.call('GET', '/api/cart'), 401);

  console.log(`\n${passed} passed, ${failed} failed\n`);
  process.exit(failed ? 1 : 0);
}

void main();
