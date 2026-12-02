# Member 2 · Stage 2: Catalog (screens 26 Categories, 24 Products, 25 Product form)

> Updated for **MongoDB + Mongoose** and the new ER diagram (categories now have a description).

**Goal of this stage:** the seller can manage what they sell (FR3 categories, FR4 products and services).
Every page reuses the Stage 1 shell (`initSellerPage`), so each script only contains that page's own logic.

## 1. Files in this stage

| File | Screen | API calls |
| --- | --- | --- |
| `client/seller/categories.html` + `categories.js` | 26 Categories | GET, POST, PUT, DELETE `/api/seller/categories` |
| `client/seller/products.html` + `products.js` | 24 Products list | GET `/api/seller/products`, DELETE `/api/seller/products/:id` |
| `client/seller/product-form.html` + `product-form.js` | 25 Add / edit product | GET categories, GET `/api/seller/products/:id`, POST or PUT |
| `server/routes/seller.routes.js` | | **new:** `GET /api/seller/products/:id` (load one product for the edit form) |

## 2. The order things depend on each other

```
vitrine  ──has──▶  categories  ──group──▶  products
(stage 1)          (screen 26)             (screens 24, 25)
```

A product **must** have a category (`categoryId` is `required` in the Product model), so the product form checks first: no categories means
it shows "Add a category first" with a link to screen 26 instead of the form.

## 3. Screen 26: Categories

**Load:** `GET /api/seller/categories` → `[{ id, name, description, productCount }]` (counted with one MongoDB aggregation), drawn as the design's table ("3 products").

| Action | Request | Possible answers |
| --- | --- | --- |
| Add category | `POST /api/seller/categories { name, description }` | 201 created · 400 empty name · **409 name already used** (case-insensitive, unique inside a vitrine) |
| Rename | `PUT /api/seller/categories/:id { name }` | 200 · 404 not my category · 409 duplicate |
| Delete | `DELETE /api/seller/categories/:id` | 204 · **409 "still has N products"** |

The 409 on delete is the rule written under the table: *"A category with products can't be deleted."*
MongoDB has no foreign keys, so the route does the check itself: it counts the category's products first.

After every change the page calls `load()` again, so the table always shows what is really in the database.

## 4. Screen 24: Products list

**Load:** `GET /api/seller/products` → every product of **my** vitrine with its `category_name`.

- The subtitle "5 products in 2 categories" is calculated in the browser from that list (a `Set` of category ids).
- Price uses `sar()` from the shell: `SAR 65.00`, the design's format.
- Availability: the green check (`.ok`) or the grey "Unavailable" (`.na`); unavailable images are faded.
- **Edit** is a plain link to `product-form.html?id=<product id>`.
- **Delete** asks for confirmation → `DELETE` → 204 → reload. A product that is in a past request answers **409** (orders point to it), so mark it unavailable instead. Deleting also removes its favorites and cart items, because MongoDB has no ON DELETE CASCADE: the route does it.

## 5. Screen 25: ONE form for add AND edit

The URL decides the mode:

```js
const productId = Number(getParam('id')) || null;
// product-form.html       -> productId = null -> "Add product"
// product-form.html?id=66f1…  -> productId = '66f1…' (a MongoDB id) -> "Edit product"
```

| Step | Add mode | Edit mode |
| --- | --- | --- |
| 1 | load categories into the `<select>` | same |
| 2 | empty form | `GET /api/seller/products/:id` → `fillForm()`; a 404 (not my product) goes back to the list |
| 3 | title "Add product", button "Add product" | title "Edit product", "Save changes", **Delete product** visible |
| 4 | Save → `POST /api/seller/products` (201) | Save → `PUT /api/seller/products/:id` (full update) |
| 5 | back to `products.html` | back to `products.html` |

**Availability** uses two radio cards with the values `available` and `unavailable` (the ER's AvailabilityStatus), sent as they are.

**Validation happens on the server** (`productError()` in `seller.routes.js`): name, price and category are required,
the price must be 0 or more, and the category must belong to *my* vitrine. Any 400 message is shown under the form.

## 6. Product photos

The demo products use free photos from **Unsplash** (`https://images.unsplash.com/photo-...`), listed with their
photographers in `docs/photo-credits.md`. A seller adds a photo by pasting its link into **Image URL**; the preview
updates while typing (`wirePreview()`). If a link is broken or the laptop is offline, `IMG_FALLBACK` swaps in
`/img/placeholder.svg`, so the page never shows a broken image. Run `npm run seed` once to load the new photo links.

## 7. Ownership: why a seller can only touch their own products

Every query in `seller.routes.js` includes `vitrineId: req.vitrine._id` (my vitrine, found from the session), for example `Product.findOne({ _id: id, vitrineId: req.vitrine._id })`.
Opening `product-form.html?id=6` (a product of Najd Dates) while logged in as Sara answers **404 Product not found**,
and the page sends her back to her list. Tested in the browser.

## 8. How to explain it in one minute

"Categories come first, because every product needs one. The categories page creates, renames and deletes with POST, PUT
and DELETE, and the server refuses duplicates and refuses to delete a category that still has products, with a 409.
Products use one form for adding and editing: the id in the URL switches between POST and PUT. And every query is
limited to my own vitrine, so other sellers' products answer 404."
