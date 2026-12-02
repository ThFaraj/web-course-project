# Member 2 · Stage 3: Dashboard (screen 21) and connecting everything

> Updated for **MongoDB + Mongoose** and the new ER diagram.

**Goal of this stage:** the seller dashboard (FR10): "number of products, number of categories, number of
requests, requests by status, and other relevant statistics". It is the page where all of Member 2's data and
Member 4's requests meet.

## 1. Files in this stage

| File | What changed |
| --- | --- |
| `server/routes/seller.routes.js` | `GET /api/seller/dashboard` now also returns `pendingOrders` and `recentOrders` |
| `client/seller/dashboard.html` + `dashboard.js` | Screen 21, built from one API call |

## 2. One request feeds the whole page

```
dashboard.js ── GET /api/seller/dashboard ──▶ seller.routes.js ── a few MongoDB queries on MY vitrine ──▶ MongoDB Atlas
             ◀────────────── one JSON object with every number on the page ──────────────
```

The answer looks like this (shortened):

```json
{
  "vitrine": { "id": 1, "name": "Qahwa Corner", "status": "active" },
  "counts": { "products": 5, "availableProducts": 4, "categories": 2, "orders": 3, "favorites": 2 },
  "orders_by_status": { "pending": 1, "accepted": 0, "ready": 1, "completed": 1 },
  "completedOrdersValue": 175,
  "topProducts": [ { "name": "Ethiopian Yirgacheffe 250g", "quantity": 5 } ],
  "pendingOrders": [ { "id": "66f1…", "totalAmount": 110, "orderDate": "...", "customerName": "Omar Aldossary" } ],
  "recentOrders":  [ { "id": "66f1…", "status": "pending", "totalAmount": 110, "itemCount": 2, "customerName": "Omar Aldossary", "orderDate": "..." } ]
}
```

## 3. The MongoDB queries behind each part of the screen

| Part of screen 21 | Query idea (Mongoose) |
| --- | --- |
| Products / Categories / Requests cards | `Model.countDocuments({ vitrineId })` |
| Requests by status bars | count the vitrine's orders per `status` (like GROUP BY), starting from a default of 0 for every status so all four bars always show |
| Green "N pending requests" card | `... WHERE status = 'pending' ORDER BY id DESC LIMIT 3`, joined with `users` for the customer's name |
| Recent requests table | `Order.find({ vitrineId }).sort({ orderDate: -1 })`, first 5, plus an aggregation `$group … $sum: '$quantity'` on `orderitems` for the Items column |
| Line under the bars | the sum of `totalAmount` of completed orders, and `Favorite.countDocuments` for my products (the "other relevant statistics") |

Every query is filtered with `vitrineId: req.vitrine._id`, so the numbers are always for **my** vitrine only.

## 4. How dashboard.js draws the screen

`main()` runs the guard, writes the greeting ("Good afternoon, Sara") and today's date, calls the API once, then builds
the page from small functions. Each function returns one block of HTML:

| Function | Draws |
| --- | --- |
| `nextStepsHTML()` | only for a brand-new vitrine with 0 products: "Your vitrine is ready", then add a category or a product |
| `pendingCardHTML()` | the green card: count, newest 3 pending, "Review pending requests" |
| `statusCardHTML()` | four coloured bars; the longest bar = the largest count (`width = n / max * 100%`) |
| `statCardHTML()` | the three number cards; each one is a link (Products, Categories, Requests) |
| `recentHTML()` | the 5 newest requests with `statusBadge()` and `whenText()` ("Today, 2:05 PM") |

## 5. Connecting the dots across the team

```
Member 3 (storefront) ── customer adds products ──▶ Member 4 (cart) ── submit ──▶ orders collection
                                                                                    │
Member 2 dashboard  ◀── reads orders of MY vitrine (counts, pending, recent) ───────┘
       │
       └── "Review pending requests", "Open", "View all", sidebar "Requests" ──▶ Member 4's page /orders/incoming.html
                                                                                 (accept → ready → completed)
```

- **Member 2 only reads** the orders collection. Changing a request's status is Member 4's route (`PATCH /api/orders/:id/status`).
- Screens **22 Requests** and **23 Request details** in the design belong to **Member 4** in the implementation plan,
  so they were not built here. The dashboard and sidebar link to Member 4's page, so everything already works together.
  Send those two designs to Member 4.

## 6. How it was tested

- `npm run check`: all **76** API checks pass on a real MongoDB 8 replica set (the same setup as Atlas).
- A browser run (Playwright) of the full seller journey: register a new seller → redirected to create → create the vitrine →
  dashboard shows "Your vitrine is ready" → add categories (duplicate gives 409) → product form without categories asks for
  one → add a product (negative price gives 400) → edit it → deleting a used category gives 409 → settings (a bad email gives 400,
  Discard restores) → another seller's product id redirects back. No JavaScript errors.
- Phone width (390 px): the sidebar becomes a top bar and the tables become cards (the design's responsive rules).

## 7. How to explain it in one minute

"The dashboard makes one GET request. The server runs a few MongoDB counts and group-by aggregations, always on my own vitrine,
and returns one JSON object. The page draws it in small pieces: pending requests, bars by status, totals and the
recent requests table. Requests are Member 4's part: my dashboard only reads them and links to Member 4's page,
where the seller accepts them and moves them forward."
