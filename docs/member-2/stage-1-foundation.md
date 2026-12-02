# Member 2 · Stage 1: Foundation (design, seller shell, screens 20 and 27)

> Updated for **MongoDB + Mongoose** and the new ER diagram. Ids are 24-character strings; JSON fields are camelCase.

**Goal of this stage:** every seller page gets the approved design, the same left sidebar, and the same "page guard".
Then the two vitrine screens are built on top: **20 Create your vitrine** and **27 Vitrine settings** (FR2).

## 1. Files in this stage

| File | What it does |
| --- | --- |
| `client/seller/vitrine.css` | The design's stylesheet, copied exactly as delivered (DM Sans, palm green `#1F6A4F`, buttons, cards, tables, sidebar) |
| `client/seller/seller.css` | Small extras the live app needs (page frame, logo initials, error text, fixed toast). The design file stays untouched |
| `client/seller/seller-layout.js` | The seller **shell**: sidebar, page guard, helpers (`sar()`, `statusBadge()`, `whenText()`, radio cards, image preview) |
| `client/seller/create.html` + `create.js` | Screen 20: create the vitrine (POST) |
| `client/seller/vitrine.html` + `vitrine.js` | Screen 27: edit the vitrine (PUT) |
| `server/routes/seller.routes.js` | `GET /api/seller/vitrine` now also returns `pendingOrders` (the number on the sidebar) |

Why `vitrine.css` sits in `client/seller/`: the plan says shared files belong to Member 1. Keeping the design CSS in our
own folder means we change nobody else's files. When Member 1 adopts it for the whole site, it can move to `client/css/`.

## 2. How every seller page is built

Every seller HTML page has the same skeleton:

```html
<div class="r-side seller-shell">
  <aside id="sidebar" class="side"></aside>     <!-- filled by seller-layout.js -->
  <main id="main" class="seller-main"> ...page content... </main>
</div>
<script src="/js/api.js"></script>               <!-- Member 1: api.get/post/put/del -->
<script src="/js/layout.js"></script>            <!-- Member 1: escapeHtml, toast, homeFor ... -->
<script src="/seller/seller-layout.js"></script> <!-- Member 2: sidebar + guard -->
<script src="/seller/products.js"></script>      <!-- this page's own code -->
```

The **order of the scripts matters**: each file uses functions from the files loaded before it.
We reuse Member 1's helpers but **not** `initPage()`, because seller pages have a sidebar instead of the top navbar.

## 3. The page guard: `initSellerPage()`

Each page's script starts with:

```js
const ctx = await initSellerPage('products'); // which sidebar link to highlight
if (!ctx) return;                              // the guard sent the visitor elsewhere
```

What happens inside, step by step:

1. `GET /api/auth/me` → who is logged in?
   - nobody → go to `/auth/login.html?next=<this page>` (log in, then come back)
   - a customer or admin → go to their own home page
2. `GET /api/seller/vitrine` → does this seller have a vitrine?
   - **200** → yes (the response includes `pendingOrders`)
   - **404** with `code: "NO_VITRINE"` → not yet
3. Send the seller to the right place:
   - page needs a vitrine, but there is none → `create.html` (screen 20)
   - page is `create.html`, but the vitrine exists → `dashboard.html`
4. Draw the sidebar and return `{ user, vitrine }` to the page.

This is the UX guard. **Real security stays on the server**: `requireRole('seller')` answers 401/403, and every seller
query is filtered with `req.vitrine._id` (MongoDB's id of my vitrine), so even a hand-made request can never reach another seller's data.

## 4. The sidebar

`renderSidebar(user, vitrine, active)` writes the design's sidebar into `<aside id="sidebar">`:

- logo + "Seller" tag
- the vitrine's logo and name with **View my vitrine** (opens Member 3's public page)
- links: Dashboard, **Requests**, Products, Categories, Vitrine settings
  - **Requests goes to `/orders/incoming.html`**: that page belongs to **Member 4** in the plan
  - the small number next to Requests = `vitrine.pendingOrders`
  - with no vitrine yet, the links are greyed out (`class="off"`), as in screen 20
- the user's name and email, and **Log out** (`POST /api/auth/logout`)

`vitrineLogoHTML()` shows the logo image, or the vitrine's initials in a coloured square when there is no logo, like the design's "np".

## 5. Screen 20: Create your vitrine

```
create.js ──POST /api/seller/vitrine { name, description, logo, contactInfo, status:"active" }──▶ server
          ◀── 201 Created + the new vitrine ──  then go to dashboard.html?welcome=1
          ◀── 400 "Vitrine name is required" ──  shown under the form
          ◀── 409 "You already have a vitrine" (the ER allows many, the app allows ONE per seller)
```

The logo field is a URL (our simplification instead of a file upload). `wirePreview()` updates the small preview while you type.

## 6. Screen 27: Vitrine settings

- The form is filled from `ctx.vitrine`, which the guard already loaded: **no second request needed**.
- **Status** uses the design's radio cards; `wireRadioCards()` adds `radio-on` to the checked card.
  `inactive` hides the vitrine from customers (Member 3's routes only show `status = 'active'`).
- **Save changes** → `PUT /api/seller/vitrine` with every field (PUT = full update) → `toast('Vitrine saved')`.
- **Discard changes** puts back the last saved values without calling the server.
- **The browser never sends a vitrine id.** The server finds "my vitrine" from the session (`loadMyVitrine`),
  so a seller cannot edit someone else's vitrine even by changing the request.

## 7. Differences from the design (on purpose)

| Design | What we built | Why |
| --- | --- | --- |
| Upload / Replace logo button | A logo **URL** field with live preview | The plan stores images as URLs (no file upload) |
| Phone, WhatsApp, email and address fields | ONE "Contact information" field (`contactInfo`) | The new ER diagram has a single ContactInfo attribute |

## 8. How to explain it in one minute

"Every seller page loads the same shell. The guard checks who you are and whether you have a vitrine, then sends you to
the right page: no vitrine means the create screen. Creating is a POST and editing is a PUT. The server always uses your own
vitrine from the session, so you can never touch another seller's vitrine."
