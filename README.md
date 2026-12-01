# Vitrine Platform (SWE 381)

A small marketplace of shop windows ("vitrines"): customers browse and order, sellers manage their own vitrine, and an admin watches the platform.
Plain **HTML/CSS/JavaScript** in the browser, an **Express REST API**, and one **SQLite** file.

## Run it

1. Install **Node.js 22.13 or newer** (the current LTS is best). Check with `node --version`.
2. In this folder:

   ```
   npm install
   npm start
   ```

3. Open **http://localhost:3000**. The first start creates `data/vitrine.db` and fills it with demo data.

Always open the pages through http://localhost:3000, not by double-clicking the HTML files or using Live Server: the pages and the API must come from the same address.

`npm run dev` restarts the server automatically when you change a file in `server/`. After a restart you need to log in again, because sessions live in memory.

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
| `npm run check` | With the server running, tests the whole API flow (about 74 checks). Run `npm run seed` afterwards to remove the test data. |

## Who owns what

| Member | Module | Backend (`server/`) | Frontend (`client/`) | Tables |
| --- | --- | --- | --- | --- |
| 1 | Platform, accounts, admin (FR1, FR10) | `server.js`, `db.js`, `seed.js`, `middleware/`, `utils/`, `routes/auth.routes.js`, `routes/admin.routes.js` | `css/`, `js/`, `auth/`, `admin/` | users |
| 2 | Seller studio (FR2, FR3, FR4, FR10) | `routes/seller.routes.js` | `seller/` | vitrines, categories, products |
| 3 | Storefront (FR5, FR6, FR7) | `routes/catalog.routes.js`, `routes/favorites.routes.js` | `index.html`, `shop/` | favorites |
| 4 | Cart and orders (FR8, FR9) | `routes/cart.routes.js`, `routes/orders.routes.js` | `orders/` | carts, cart_items, orders, order_items |

Shared files (`server.js`, `db.js`, `middleware/`, `utils/`, `css/style.css`, `js/api.js`, `js/layout.js`) are changed only through Member 1.

## Folder map

```
vitrine-platform/
├── package.json
├── server/                 backend (Node.js + Express)
│   ├── server.js           starts the app, mounts every router
│   ├── db.js               opens SQLite, runs schema.sql
│   ├── schema.sql          the 9 tables, constraints and 2 safety-net triggers
│   ├── seed.js             demo data
│   ├── middleware/         auth.js (401/403 checks), errors.js (clean JSON errors)
│   ├── utils/validate.js   small validation helpers
│   └── routes/             one file per module (see the table above)
├── client/                 frontend (HTML + CSS + JS, no framework)
│   ├── index.html          home page
│   ├── css/style.css       the one shared stylesheet
│   ├── js/api.js           fetch wrapper: api.get/post/put/patch/del
│   ├── js/layout.js        navbar by role, initPage() guard, helpers
│   ├── auth/  admin/  seller/  shop/  orders/
│   └── img/                demo images
├── tests/api-check.js      integration check (npm run check)
└── data/vitrine.db         created on first start (not in Git)
```

## Rules to remember

- JSON field names are exactly the database column names (`image_url`, `vitrine_id`, `is_available`).
- Errors always come back as `{ "error": "message" }` with the right status code (400, 401, 403, 404, 409).
- A cart holds products from **one vitrine** only (`409` with `code: "CART_OTHER_VITRINE"` otherwise).
- Order status moves one step at a time: `pending → accepted → ready → completed` (`409` otherwise).
- Not built on purpose: online payment, payment gateways, card processing, delivery, refunds, stock counts.
