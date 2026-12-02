// Member 3: pieces shared by the storefront pages (design screens 03 to 07, and 11 to 13 on phones).
// Load after /js/api.js and /js/layout.js. Names start with "shop" so they never clash with other members' helpers.

/* ---------- Small helpers ---------- */

// "SAR 78.00"  (the design's money format)
const shopMoney = (amount) => `SAR ${(Number(amount) || 0).toFixed(2)}`;

const SHOP_ICONS = {
  heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  off: '<circle cx="12" cy="12" r="9"/><path d="M5.6 5.6l12.8 12.8"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
};
function shopIcon(name, size = 18, fill = 'none') {
  return `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="${fill}" stroke="currentColor" stroke-width="1.9"
               stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${SHOP_ICONS[name]}</svg>`;
}

// A vitrine's logo image, or its initials in a coloured square when it has none
function shopLogoHTML(name, logo, size) {
  if (logo) {
    return `<img class="shop-logo" src="${escapeHtml(logo)}" alt="${escapeHtml(name)} logo" width="${size}" height="${size}"
                 style="width:${size}px;height:${size}px" ${IMG_FALLBACK}>`;
  }
  const initials = String(name || '?').split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toLowerCase();
  return `<span class="shop-logo shop-initials" role="img" aria-label="${escapeHtml(name)} logo"
                style="width:${size}px;height:${size}px;font-size:${Math.round(size * 0.42)}px">${escapeHtml(initials)}</span>`;
}

// "Good morning" / "Good afternoon" / "Good evening"
function shopGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

/* ---------- Cards ---------- */

// Home page (screen 03): a vitrine with a cover photo and its logo overlapping the photo
function vitrineCardHTML(v) {
  const kinds = (v.categoryNames || []).slice(0, 3).join(' · ');
  return `
    <a class="pcard vcard" href="/shop/vitrine.html?id=${encodeURIComponent(v.id)}">
      <img class="vcover" src="${imageSrc(v.coverImage)}" alt="" loading="lazy" ${IMG_FALLBACK}>
      <div class="vbody">
        <span class="vlogo-ring">${shopLogoHTML(v.name, v.logo, 52)}</span>
        <h3>${escapeHtml(v.name)}</h3>
        ${kinds ? `<p class="muted vkinds">${escapeHtml(kinds)}</p>` : ''}
        <p class="vdesc">${escapeHtml(v.description || '')}</p>
        <p class="muted num vcount">${plural(v.productCount, 'product')}</p>
      </div>
    </a>`;
}

// A product or service (vitrine page, search results, favorites).
// options.showVitrine: the small logo + vitrine name line (search and favorites)
// options.favorite:    true / false draws the heart button, null hides it (sellers and admins)
// options.remove:      adds the "Remove from favorites" button (favorites page)
function productCardHTML(p, options = {}) {
  const { showVitrine = false, favorite = null, remove = false } = options;
  const link = `/shop/product.html?id=${encodeURIComponent(p.id)}`;
  const unavailable = p.availabilityStatus !== 'available';
  return `
    <div class="pcard">
      <div class="pimg-box">
        <a href="${link}" tabindex="-1" aria-hidden="true">
          <img class="pimg${unavailable ? ' pimg-off' : ''}" src="${imageSrc(p.image)}" alt="" loading="lazy" ${IMG_FALLBACK}></a>
        ${favorite === null ? '' : favButtonHTML(p.id, favorite)}
      </div>
      <div class="pbody">
        ${showVitrine ? `<span class="muted pvit">${shopLogoHTML(p.vitrineName, p.vitrineLogo, 18)}${escapeHtml(p.vitrineName)}</span>` : ''}
        <a href="${link}" class="pname" title="${escapeHtml(p.name)}">${escapeHtml(p.name)}</a>
        <span class="num pprice">${shopMoney(p.price)}</span>
        ${unavailable ? `<span class="na">${shopIcon('off', 14)}Unavailable</span>` : ''}
        ${remove ? `<button class="btn btn-sm btn-ghost premove" type="button" data-remove="${escapeHtml(p.id)}">Remove from favorites</button>` : ''}
      </div>
    </div>`;
}

/* ---------- Favorites (the heart button) ---------- */

function favButtonHTML(productId, saved) {
  return `<button class="fav${saved ? ' fav-on' : ''}" type="button" data-fav="${escapeHtml(productId)}" aria-pressed="${saved}"
                  aria-label="${saved ? 'Remove from favorites' : 'Save to favorites'}">${shopIcon('heart', 18, saved ? 'currentColor' : 'none')}</button>`;
}

// The ids of my saved products, so the hearts start filled. Guests, sellers and admins: null (no hearts).
//   guest -> empty Set (hearts shown; clicking one goes to the login page)
async function shopFavoriteIds(user) {
  if (!user) return new Set();
  if (user.role !== 'customer') return null;
  try {
    return new Set((await api.get('/api/favorites')).map((p) => p.id));
  } catch {
    return new Set();
  }
}

// One click handler for every heart inside "box". favIds is updated so re-drawn cards stay correct.
function wireFavButtons(box, user, favIds, onChange) {
  box.addEventListener('click', async (event) => {
    const button = event.target.closest('[data-fav]');
    if (!button) return;
    if (!user) { // guests log in first, then come back to this page
      location.href = `/auth/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
      return;
    }
    const id = button.dataset.fav;
    const saved = favIds.has(id);
    button.disabled = true;
    try {
      if (saved) {
        await api.del(`/api/favorites/${encodeURIComponent(id)}`);
        favIds.delete(id);
      } else {
        await api.post('/api/favorites', { productId: id });
        favIds.add(id);
      }
      button.outerHTML = favButtonHTML(id, !saved);
      toast(saved ? 'Removed from favorites' : 'Saved to favorites');
      if (onChange) onChange(id, !saved);
    } catch (err) {
      button.disabled = false;
      toast(err.message, 'error');
    }
  });
}

/* ---------- Footer (same on every storefront page) ---------- */

function renderShopFooter() {
  const footer = document.getElementById('shop-footer');
  if (!footer) return;
  footer.innerHTML = `
    <div class="wrap shop-foot">
      <div class="shop-foot-brand">
        <a href="/" class="shop-brand" aria-label="Vitrine home">
          <svg width="23" height="23" viewBox="0 0 28 28" aria-hidden="true"><rect width="28" height="28" rx="7" fill="#1F6A4F"/>
            <path d="M8 9.5h12" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>
            <path d="M9.2 13l4.8 6.8 4.8-6.8" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>
          <span>vitrine</span></a>
        <p class="muted">Local shops in one place. Build a cart and send your request to the shop.</p>
      </div>
      <nav aria-label="Footer" class="shop-foot-links"><a href="/">All vitrines</a><a href="/shop/search.html">Search</a></nav>
      <p class="muted shop-copy">© ${new Date().getFullYear()} Vitrine</p>
    </div>`;
}
