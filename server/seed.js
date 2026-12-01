// Shared demo data = the team's "mock data". Every member can work from day one with it.
// It loads automatically the first time the server starts (empty database).
// To reset everything back to this data: stop the server, run `npm run seed`, start again.
const bcrypt = require('bcryptjs');
const { db, transaction } = require('./db');

function seed() {
  transaction(() => {
    // ---------- users (password for each account is shown in README.md) ----------
    const addUser = db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)');
    const user = (name, email, password, role) =>
      Number(addUser.run(name, email, bcrypt.hashSync(password, 10), role).lastInsertRowid);

    user('Platform Admin', 'admin@vitrine.com', 'admin123', 'admin');
    const sara = user('Sara Alqahtani', 'sara@vitrine.com', 'seller123', 'seller');
    const khalid = user('Khalid Alotaibi', 'khalid@vitrine.com', 'seller123', 'seller');
    const fahad = user('Fahad Alshehri', 'fahad@vitrine.com', 'seller123', 'seller');
    const noura = user('Noura Alsubaie', 'noura@vitrine.com', 'customer123', 'customer');
    const omar = user('Omar Aldossary', 'omar@vitrine.com', 'customer123', 'customer');

    // ---------- vitrines ----------
    const addVitrine = db.prepare(`INSERT INTO vitrines (seller_id, name, description, logo_url, contact_phone, contact_email)
                                   VALUES (?, ?, ?, ?, ?, ?)`);
    const vitrine = (...values) => Number(addVitrine.run(...values).lastInsertRowid);

    const qahwa = vitrine(sara, 'Qahwa Corner', 'Specialty coffee beans and brewing tools, roasted every week.',
      '/img/vitrines/qahwa.svg', '050 000 0001', 'hello@qahwa.example');
    const najd = vitrine(khalid, 'Najd Dates', 'Saudi dates and gift boxes, packed fresh for every order.',
      '/img/vitrines/najd.svg', '050 000 0002', 'orders@najd.example');
    const pixel = vitrine(fahad, 'Pixel Print Studio', 'Printing and design services for small businesses and students.',
      '/img/vitrines/pixel.svg', '050 000 0003', 'studio@pixel.example');

    // ---------- categories + products / services ----------
    const addCategory = db.prepare('INSERT INTO categories (vitrine_id, name) VALUES (?, ?)');
    const category = (vitrineId, name) => Number(addCategory.run(vitrineId, name).lastInsertRowid);
    const addProduct = db.prepare(`INSERT INTO products (vitrine_id, category_id, name, description, image_url, price, is_available)
                                   VALUES (?, ?, ?, ?, ?, ?, ?)`);
    const product = (...values) => Number(addProduct.run(...values).lastInsertRowid);

    const beans = category(qahwa, 'Coffee beans');
    const tools = category(qahwa, 'Brewing tools');
    const ethiopian = product(qahwa, beans, 'Ethiopian Yirgacheffe 250g', 'Light roast with citrus and jasmine notes.', '/img/products/beans.svg', 65, 1);
    const colombian = product(qahwa, beans, 'Colombian Supremo 250g', 'Medium roast with chocolate and caramel notes.', '/img/products/beans.svg', 55, 1);
    const khawlani = product(qahwa, beans, 'Saudi Khawlani 250g', 'Jazan-grown beans for traditional Saudi coffee.', '/img/products/beans.svg', 80, 1);
    const v60 = product(qahwa, tools, 'V60 pour-over dripper', 'Ceramic dripper for clean, bright cups.', '/img/products/tools.svg', 45, 1);
    product(qahwa, tools, 'Gooseneck kettle', 'Slow, precise pouring for pour-over coffee.', '/img/products/tools.svg', 120, 0); // unavailable

    const datesCategory = category(najd, 'Dates');
    const gifts = category(najd, 'Gift boxes');
    const sukkari = product(najd, datesCategory, 'Sukkari dates 1kg', 'Soft and sweet, from Al-Qassim.', '/img/products/dates.svg', 40, 1);
    const ajwa = product(najd, datesCategory, 'Ajwa dates 500g', 'Dark and rich, from Al-Madinah.', '/img/products/dates.svg', 70, 1);
    product(najd, gifts, 'Eid gift box', 'Mixed dates in a wooden box.', '/img/products/giftbox.svg', 150, 1);
    product(najd, gifts, 'Maamoul box (24 pieces)', 'Date-filled maamoul cookies.', '/img/products/giftbox.svg', 60, 1);

    const printing = category(pixel, 'Printing');
    const design = category(pixel, 'Design services');
    const cards = product(pixel, printing, 'Business cards (100 pieces)', 'Double-sided, matte finish, ready in two days.', '/img/products/printing.svg', 90, 1);
    product(pixel, printing, 'A5 flyers (50 pieces)', 'Full-colour flyers on glossy paper.', '/img/products/printing.svg', 75, 1);
    product(pixel, design, 'Logo design', 'Three logo ideas and two rounds of changes.', '/img/products/design.svg', 350, 1);
    product(pixel, design, 'Social media post design', 'One post designed to your brand colours.', '/img/products/design.svg', 120, 1);

    // ---------- favorites ----------
    const addFavorite = db.prepare('INSERT INTO favorites (user_id, product_id) VALUES (?, ?)');
    addFavorite.run(noura, ethiopian);
    addFavorite.run(noura, ajwa);
    addFavorite.run(omar, khawlani);

    // ---------- orders in different statuses (so both dashboards have data) ----------
    const addOrder = db.prepare('INSERT INTO orders (customer_id, vitrine_id, status, total) VALUES (?, ?, ?, ?)');
    const addItem = db.prepare('INSERT INTO order_items (order_id, product_id, product_name, unit_price, quantity) VALUES (?, ?, ?, ?, ?)');
    const getProduct = db.prepare('SELECT name, price FROM products WHERE id = ?');
    const order = (customerId, vitrineId, status, lines) => { // lines = [[productId, quantity], ...]
      const items = lines.map(([productId, quantity]) => ({ productId, quantity, ...getProduct.get(productId) }));
      const total = items.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const orderId = addOrder.run(customerId, vitrineId, status, total).lastInsertRowid;
      for (const i of items) addItem.run(orderId, i.productId, i.name, i.price, i.quantity);
    };
    order(noura, qahwa, 'completed', [[ethiopian, 2], [v60, 1]]);
    order(omar, qahwa, 'ready', [[khawlani, 1]]);
    order(omar, najd, 'accepted', [[sukkari, 2]]);
    order(omar, qahwa, 'pending', [[colombian, 2]]);
    order(noura, pixel, 'pending', [[cards, 1]]);
  });
}

function reset() {
  db.exec(`
    DELETE FROM order_items; DELETE FROM orders; DELETE FROM cart_items; DELETE FROM carts;
    DELETE FROM favorites; DELETE FROM products; DELETE FROM categories; DELETE FROM vitrines;
    DELETE FROM users; DELETE FROM sqlite_sequence;`);
}

// `npm run seed`  ->  wipe everything and load the demo data again
if (require.main === module) {
  reset();
  seed();
  console.log('Database reset to the demo data.');
}

module.exports = { seed };
