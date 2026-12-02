# Vitrine Platform (SWE 381)

A small marketplace of shop windows ("vitrines"): customers browse and order, sellers manage their own vitrine, and an admin watches the platform.
Plain **HTML/CSS/JavaScript** in the browser, an **Express REST API**, and **MongoDB Atlas** (through Mongoose).

## Run it

1. Install **Node.js 22.13 or newer** (the current LTS is best). Check with `node --version`.
2. Get a free MongoDB database (5 minutes, once per person):
   1. Sign up at **https://www.mongodb.com/atlas** and create a **free (M0) cluster**.
   2. **Database Access**: add a database user with a password.
   3. **Network Access**: add your IP address (for a class project, "Allow access from anywhere" is fine).
   4. **Connect > Drivers**: copy the connection string.
3. In this folder, copy `.env.example` to a new file named `.env` and paste the string as `MONGODB_URI`.
   Put your password in it and add the database name `vitrine` after `.net/`:
   ```
   MONGODB_URI=mongodb+srv://ahmed:MyPassword@cluster0.abcde.mongodb.net/vitrine?retryWrites=true&w=majority
   ```
   `.env` holds your password, so it is never committed (it is in `.gitignore`).
4. Install and start:
   ```
   npm install
   npm start
   ```
5. Open **http://localhost:3000**. On the first start the empty database is filled with demo data.

Always open the pages through http://localhost:3000, not by double-clicking the HTML files or using Live Server.

`npm run dev` restarts the server automatically when you change a file in `server/`. After a restart you need to log in again, because sessions live in memory.

Each member can use their own free cluster while developing (your test data stays yours). For the presentation, use one cluster and run `npm run seed` before the demo.

## Demo accounts

| Role | Email | Password |
| --- | --- | --- |
| Customer | noura@vitrine.com | customer123 |
| Customer | omar@vitrine.com | customer123 |
| Seller (Qahwa Corner) | sara@vitrine.com | seller123 |
| Seller (Najd Dates) | khalid@vitrine.com | seller123 |
| Seller (Pixel Print Studio) | fahad@vitrine.com | seller123 |
| Admin | admin@vitrine.com | admin123 |

The login page has buttons that fill these in for you.

## Useful commands

| Command | What it does |
| --- | --- |
| `npm start` | Starts the app on port 3000 |
| `npm run dev` | Same, and restarts when server files change |
| `npm run seed` | Resets the database to the demo data (stop the server first) |
| `npm run check` | With the server running, tests the whole API flow (76 checks). Run `npm run seed` afterwards to remove the test data. |

## Who owns what

| Member | Module | Backend (`server/`) | Frontend (`client/`) | Collections |
| --- | --- | --- | --- | --- |
| 1 | Platform, accounts, admin (FR1, FR10) | `server.js`, `db.js`, `seed.js`, `middleware/`, `utils/`, `models/User.js`, `routes/auth.routes.js`, `routes/admin.routes.js` | `css/`, `js/`, `auth/`, `admin/` | users |
| 2 | Seller studio (FR2, FR3, FR4, FR10) | `models/Vitrine.js`, `Category.js`, `Product.js`, `routes/seller.routes.js` | `seller/` | vitrines, categories, products |
| 3 | Storefront (FR5, FR6, FR7) | `models/Favorite.js`, `routes/catalog.routes.js`, `routes/favorites.routes.js` | `index.html`, `shop/` | favorites |
| 4 | Cart and orders (FR8, FR9) | `models/Cart.js`, `CartItem.js`, `Order.js`, `OrderItem.js`, `routes/cart.routes.js`, `routes/orders.routes.js` | `orders/` | carts, cartitems, orders, orderitems |

Shared files (`server.js`, `db.js`, `middleware/`, `utils/`, `css/style.css`, `js/api.js`, `js/layout.js`) are changed only through Member 1.

## Folder map

```
vitrine-platform/
├── package.json
├── .env.example            copy to .env and paste your MongoDB Atlas connection string
├── server/                 backend (Node.js + Express + Mongoose)
│   ├── server.js           connects to MongoDB, mounts every router, starts the app
│   ├── db.js               MongoDB connection + JSON settings (id instead of _id)
│   ├── models/             9 Mongoose models, one per entity of the ER diagram
│   ├── seed.js             demo data
│   ├── middleware/         auth.js (401/403 checks), errors.js (clean JSON errors)
│   ├── utils/validate.js   small validation helpers
│   └── routes/             one file per module (see the table above)
├── client/                 frontend (HTML + CSS + JS, no framework)
│   ├── index.html          home page
│   ├── css/style.css       the shared stylesheet (seller pages use seller/vitrine.css)
│   ├── js/api.js           fetch wrapper: api.get/post/put/patch/del
│   ├── js/layout.js        navbar by role, initPage() guard, helpers
│   ├── auth/  admin/  seller/  shop/  orders/
│   └── img/                logos and the placeholder image
├── docs/                   ER diagram, photo credits, Member 2 stage notes
└── tests/api-check.js      integration check (npm run check)
```

## Rules to remember

- JSON field names are exactly the Mongoose field names, in camelCase (`image`, `vitrineId`, `availabilityStatus`). Ids are 24-character strings.
- Errors always come back as `{ "error": "message" }` with the right status code (400, 401, 403, 404, 409).
- A cart holds products from **one vitrine** only (`409` with `code: "CART_OTHER_VITRINE"` otherwise).
- Order status moves one step at a time: `pending → accepted → ready → completed` (`409` otherwise).
- A product that appears in a past request cannot be deleted (`409`): mark it unavailable instead.
- Not built on purpose: online payment, payment gateways, card processing, delivery, refunds, stock counts.
