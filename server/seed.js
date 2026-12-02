
// Shared demo data = the team's mock data.
// Loads automatically the first time the server starts.
// To reset: stop server, run npm run seed, then start again.

const { mongoose, connectDB } = require('./db');

const User = require('./models/User');
const Vitrine = require('./models/Vitrine');
const Category = require('./models/Category');
const Product = require('./models/Product');
const Favorite = require('./models/Favorite');
const Cart = require('./models/Cart');
const CartItem = require('./models/CartItem');
const Order = require('./models/Order');
const OrderItem = require('./models/OrderItem');

// Free Unsplash photos
const photo = (id) =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=800&q=80`;

async function seed() {

  // ---------- users ----------
  const user = (name, email, password, role) =>
    User.create({ name, email, password, role });

  await user('Platform Admin', 'admin@vitrine.com', 'admin123', 'admin');

  const sara = await user(
    'Sara Alqahtani',
    'sara@vitrine.com',
    'seller123',
    'seller'
  );

  const khalid = await user(
    'Khalid Alotaibi',
    'khalid@vitrine.com',
    'seller123',
    'seller'
  );

  const fahad = await user(
    'Fahad Alshehri',
    'fahad@vitrine.com',
    'seller123',
    'seller'
  );

  const noura = await user(
    'Noura Alsubaie',
    'noura@vitrine.com',
    'customer123',
    'customer'
  );

  const omar = await user(
    'Omar Aldossary',
    'omar@vitrine.com',
    'customer123',
    'customer'
  );

  // ---------- vitrines ----------
  const qahwa = await Vitrine.create({
    sellerId: sara.id,
    name: 'Qahwa Corner',
    logo: '/img/vitrines/qahwa.svg',
    description: 'Specialty coffee beans and brewing tools, roasted every week.',
    contactInfo: '050 000 0001, hello@qahwa.example'
  });

  const najd = await Vitrine.create({
    sellerId: khalid.id,
    name: 'Najd Dates',
    logo: '/img/vitrines/najd.svg',
    description: 'Saudi dates and gift boxes, packed fresh for every order.',
    contactInfo: '050 000 0002, orders@najd.example'
  });

  const pixel = await Vitrine.create({
    sellerId: fahad.id,
    name: 'Pixel Print Studio',
    logo: '/img/vitrines/pixel.svg',
    description: 'Printing and design services for small businesses and students.',
    contactInfo: '050 000 0003, studio@pixel.example'
  });

  // ---------- categories and products ----------
  const category = (vitrine, name, description) =>
    Category.create({
      vitrineId: vitrine.id,
      name,
      description
    });

  const product = (
    vitrine,
    cat,
    name,
    description,
    photoId,
    price,
    availabilityStatus = 'available'
  ) =>
    Product.create({
      vitrineId: vitrine.id,
      categoryId: cat.id,
      name,
      description,
      image: photoId.startsWith('/') ? photoId : photo(photoId), // a local /img/... file or an Unsplash photo id
      price,
      availabilityStatus
    });

  // Qahwa Corner
  const beans = await category(
    qahwa,
    'Coffee beans',
    'Single-origin beans, 250 g bags'
  );

  const tools = await category(
    qahwa,
    'Brewing tools',
    'Everything for pour-over at home'
  );

  const ethiopian = await product(
    qahwa, beans, 'Ethiopian Yirgacheffe 250g',
    'Light roast with citrus and jasmine notes.',
    '1743356629215-abb470447e71', 65
  );

  const colombian = await product(
    qahwa, beans, 'Colombian Supremo 250g',
    'Medium roast with chocolate and caramel notes.',
    '1651051322036-d441b38a85fb', 55
  );

  const khawlani = await product(
    qahwa, beans, 'Saudi Khawlani 250g',
    'Jazan-grown beans for traditional Saudi coffee.',
    '1595069007456-aedfdac0ef45', 80
  );

  const v60 = await product(
    qahwa, tools, 'V60 pour-over dripper',
    'Ceramic dripper for clean, bright cups.',
    '/img/products/tools.svg', 45
  );

  await product(
    qahwa, tools, 'Gooseneck kettle',
    'Slow, precise pouring for pour-over coffee.',
    '/img/products/tools.svg', 120, 'unavailable'
  );

  // Najd Dates
  const datesCategory = await category(
    najd, 'Dates', 'Loose dates by weight'
  );

  const gifts = await category(
    najd, 'Gift boxes', 'Ready to give'
  );

  const sukkari = await product(
    najd, datesCategory, 'Sukkari dates 1kg',
    'Soft and sweet, from Al-Qassim.',
    '1629738601425-494c3d6ba3e2', 40
  );

  const ajwa = await product(
    najd, datesCategory, 'Ajwa dates 500g',
    'Dark and rich, from Al-Madinah.',
    '1642073537056-20608544f111', 70
  );

  await product(
    najd, gifts, 'Eid gift box',
    'Mixed dates in a wooden box.',
    '1764650909534-ebe7b1206466', 150
  );

  await product(
    najd, gifts, 'Maamoul box (24 pieces)',
    'Date-filled maamoul cookies.',
    '1464195244916-405fa0a82545', 60
  );

  // Pixel Print Studio
  const printing = await category(
    pixel, 'Printing', 'Cards, flyers and more'
  );

  const design = await category(
    pixel, 'Design services', 'Made by our designers'
  );

  const cards = await product(
    pixel, printing, 'Business cards (100 pieces)',
    'Double-sided, matte finish, ready in two days.',
    '1513710281312-7a43f9cdbfcc', 90
  );

  await product(
    pixel, printing, 'A5 flyers (50 pieces)',
    'Full-colour flyers on glossy paper.',
    '1624567881801-a5a85867d990', 75
  );

  await product(
    pixel, design, 'Logo design',
    'Three logo ideas and two rounds of changes.',
    '/img/products/design.svg', 350
  );

  await product(
    pixel, design, 'Social media post design',
    'One post designed to your brand colours.',
    '/img/products/design.svg', 120
  );

  // ---------- favorites ----------
  await Favorite.create([
    { userId: noura.id, productId: ethiopian.id },
    { userId: noura.id, productId: ajwa.id },
    { userId: omar.id, productId: khawlani.id }
  ]);

  // ---------- orders ----------
  const order = async (customer, vitrine, status, lines) => {
    const totalAmount = lines.reduce(
      (sum, [p, q]) => sum + p.price * q,
      0
    );

    const created = await Order.create({
      userId: customer.id,
      vitrineId: vitrine.id,
      status,
      totalAmount
    });

    await OrderItem.create(
      lines.map(([p, q]) => ({
        orderId: created.id,
        productId: p.id,
        quantity: q,
        unitPrice: p.price
      }))
    );
  };

  await order(noura, qahwa, 'completed', [
    [ethiopian, 2],
    [v60, 1]
  ]);

  await order(omar, qahwa, 'ready', [
    [khawlani, 1]
  ]);

  await order(omar, najd, 'accepted', [
    [sukkari, 2]
  ]);

  await order(omar, qahwa, 'pending', [
    [colombian, 2]
  ]);

  await order(noura, pixel, 'pending', [
    [cards, 1]
  ]);
}

// ---------- reset database ----------
async function reset() {
  for (const Model of [
    OrderItem,
    Order,
    CartItem,
    Cart,
    Favorite,
    Product,
    Category,
    Vitrine,
    User
  ]) {
    await Model.deleteMany({});
  }
}

// ---------- run seed ----------
if (require.main === module) {
  (async () => {
    await connectDB();
    await reset();
    await seed();

    console.log('Database reset to the demo data.');

    await mongoose.disconnect();
  })().catch(async (err) => {
    console.error('Seed failed:', err.message);

    if (mongoose.connection.readyState !== 0) {
      await mongoose.disconnect();
    }

    process.exit(1);
  });
}

module.exports = { seed };
