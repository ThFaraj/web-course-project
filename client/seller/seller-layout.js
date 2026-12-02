// Member 2: the seller "shell" shared by every seller page (design screens 20 to 27):
// the left sidebar, the page guard, and a few small helpers.
//
// Every seller page starts with:
//   const ctx = await initSellerPage('products');   // 'products' = the sidebar link to highlight
//   if (!ctx) return;                                // the guard sent the visitor somewhere else
//   ctx.user    -> { id, name, email, role }
//   ctx.vitrine -> the seller's vitrine (or null on the "create vitrine" page)
//
// It uses api.js and layout.js from Member 1 (api, escapeHtml, toast, homeFor ...),
// but NOT initPage(): seller pages have a sidebar instead of the top navbar.

const ICONS = {
  dashboard: '<path d="M4 13h6V4H4zM14 20h6v-9h-6zM14 4v4h6V4zM4 20h6v-4H4z"></path>',
  requests: '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"></path>',
  products: '<path d="M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10"></path>',
  categories: '<path d="M3 12V3h9l9 9-9 9zM7.5 7.5h.01"></path>',
  settings: '<path d="M4 9l1.5-5h13L20 9M4 9v11h16V9M4 9h16M9 20v-6h6v6"></path>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l-5-5 5-5M5 12h11"></path>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"></path>',
};

function icon(name, size = 18) {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
}

// "Requests" is Member 4's page (orders/incoming.html); the other links are Member 2's pages.
const SELLER_NAV = [
  { key: 'dashboard', text: 'Dashboard', href: '/seller/dashboard.html' },
  { key: 'requests', text: 'Requests', href: '/orders/incoming.html' },
  { key: 'products', text: 'Products', href: '/seller/products.html' },
  { key: 'categories', text: 'Categories', href: '/seller/categories.html' },
  { key: 'settings', text: 'Vitrine settings', href: '/seller/vitrine.html' },
];

// The page guard.
//   needsVitrine = true  (default): pages that only make sense once the vitrine exists
//   needsVitrine = false          : the "create your vitrine" page
async function initSellerPage(active, { needsVitrine = true } = {}) {
  let user = null;
  try {
    ({ user } = await api.get('/api/auth/me'));
  } catch (err) {
    toast('The server is not responding. Start it with npm start, then reload.', 'error');
    return null;
  }
  if (!user) { // not logged in: log in first, then come back here
    location.href = `/auth/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
    return null;
  }
  if (user.role !== 'seller') { // customers and admins have their own pages
    location.href = homeFor(user);
    return null;
  }

  let vitrine = null;
  try {
    vitrine = await api.get('/api/seller/vitrine'); // 404 = this seller has no vitrine yet
  } catch (err) {
    if (err.status !== 404) throw err;
  }

  if (needsVitrine && !vitrine) { location.replace('/seller/create.html'); return null; }
  if (!needsVitrine && vitrine) { location.replace('/seller/dashboard.html'); return null; }

  renderSidebar(user, vitrine, active);
  return { user, vitrine };
}

function renderSidebar(user, vitrine, active) {
  const brand = `
    <div class="side-brand">
      <a href="/seller/dashboard.html" aria-label="Vitrine home">
        <svg width="26" height="26" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="7" fill="#1F6A4F"></rect>
          <path d="M8 9.5h12" stroke="#fff" stroke-width="2.2" stroke-linecap="round"></path>
          <path d="M9.2 13l4.8 6.8 4.8-6.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"></path></svg>
        <span class="word">vitrine</span>
      </a>
      <span class="role-tag">Seller</span>
    </div>`;

  const shop = vitrine
    ? `<div class="side-shop seller-shop">${vitrineLogoHTML(vitrine, 36)}
         <div class="info"><span class="name">${escapeHtml(vitrine.name)}</span>
           <a class="view" href="/shop/vitrine.html?id=${vitrine.id}">View my vitrine ${icon('external', 12)}</a></div>
       </div>`
    : `<div class="card side-shop" style="padding:12px;font-size:13px;display:flex;flex-direction:column;gap:2px">
         <span style="font-weight:600;font-size:15px">No vitrine yet</span>
         <span class="muted">Create it to open the other pages.</span>
       </div>`;

  const links = SELLER_NAV.map((item) => {
    if (!vitrine) { // locked until the vitrine exists
      return `<a class="off" aria-disabled="true" tabindex="-1">${icon(item.key)}${item.text}</a>`;
    }
    const on = item.key === active;
    const count = item.key === 'requests' && vitrine.pendingOrders > 0
      ? `<span class="cnt num" aria-label="${vitrine.pendingOrders} pending">${vitrine.pendingOrders}</span>` : '';
    return `<a class="${on ? 'on' : ''}" href="${item.href}"${on ? ' aria-current="page"' : ''}>${icon(item.key)}${item.text}${count}</a>`;
  }).join('');

  document.getElementById('sidebar').innerHTML = `
    ${brand}
    ${shop}
    <nav class="sn hs" aria-label="Seller">${links}</nav>
    <div class="side-end" style="margin-top:auto;border-top:1px solid #E3E5E8;padding-top:12px;display:flex;flex-direction:column;gap:4px">
      <div class="side-user"><span style="font-weight:600;font-size:15px">${escapeHtml(user.name)}</span>
        <span class="muted" style="font-size:13px">${escapeHtml(user.email)}</span></div>
      <nav class="sn" aria-label="Account"><a href="#" id="logout-link">${icon('logout')}Log out</a></nav>
    </div>`;

  const logOut = async (event) => {
    event.preventDefault();
    await api.post('/api/auth/logout');
    location.href = '/auth/login.html';
  };
  document.getElementById('logout-link').addEventListener('click', (event) => { void logOut(event); });
}

/* ---------- small helpers for the seller pages ---------- */

// The vitrine's logo image, or its initials in a coloured square (like the design)
function vitrineLogoHTML(vitrine, size) {
  if (vitrine.logo) {
    return `<img class="vlogo" src="${escapeHtml(vitrine.logo)}" alt="${escapeHtml(vitrine.name)} logo"
                 width="${size}" height="${size}" style="width:${size}px;height:${size}px" ${IMG_FALLBACK}>`;
  }
  const initials = String(vitrine.name || '?').split(/\s+/).slice(0, 2).map((w) => w[0]).join('').toLowerCase();
  return `<span class="vlogo vlogo-initials" role="img" aria-label="${escapeHtml(vitrine.name)} logo"
                style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px">${escapeHtml(initials)}</span>`;
}

// Money in the design's format: "SAR 120.00"
const sar = (amount) => `SAR ${Number(amount).toFixed(2)}`;

// Status word -> the design's badge class
const STATUS_CLASS = { pending: 'st-pend', accepted: 'st-acc', ready: 'st-ready', completed: 'st-done' };
const statusBadge = (status) =>
  `<span class="st ${STATUS_CLASS[status] || 'st-off'}">${status[0].toUpperCase()}${status.slice(1)}</span>`;

// "Today, 2:05 PM" / "Yesterday, 7:15 PM" / "28 Nov 2026"  (dates arrive as ISO text)
function whenText(isoDate) {
  const date = new Date(isoDate);
  const time = date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
  const days = Math.round((new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) / 86400000);
  if (days === 0) return `Today, ${time}`;
  if (days === 1) return `Yesterday, ${time}`;
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

// The radio "cards" of the design: highlight the checked one
function wireRadioCards(container) {
  const update = () => container.querySelectorAll('.radio').forEach((card) =>
    card.classList.toggle('radio-on', card.querySelector('input').checked));
  container.addEventListener('change', update);
  update();
}

// Live image preview next to a URL field
function wirePreview(input, img) {
  const update = () => {
    img.onerror = () => { img.onerror = null; img.src = '/img/placeholder.svg'; };
    img.src = input.value.trim() || '/img/placeholder.svg';
  };
  input.addEventListener('input', update);
  update();
}
