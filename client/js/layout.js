// Member 1: shared page frame (navbar that changes by role + page guard) and small helpers.
// Every page loads /js/api.js, then this file, then its own script, which calls initPage() first.

const NAV_LINKS = {
  guest: [['Home', '/'], ['Search', '/shop/search.html']],
  customer: [['Home', '/'], ['Search', '/shop/search.html'], ['Favorites', '/shop/favorites.html'],
    ['Cart', '/orders/cart.html'], ['My orders', '/orders/my-orders.html']],
  seller: [['Dashboard', '/seller/dashboard.html'], ['My vitrine', '/seller/vitrine.html'],
    ['Categories', '/seller/categories.html'], ['Products', '/seller/products.html'], ['Orders', '/orders/incoming.html']],
  admin: [['Dashboard', '/admin/dashboard.html'], ['Browse vitrines', '/']],
};

// Logo: a shop window with one lit pane
const LOGO = `<svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
  <rect x="2" y="2" width="22" height="22" rx="3" fill="none" stroke="#1c2430" stroke-width="3"/>
  <rect x="5" y="5" width="7" height="7" fill="#b7791f"/>
  <path d="M13 3v20M3 13h20" stroke="#1c2430" stroke-width="2"/></svg>`;

function homeFor(user) {
  return { customer: '/', seller: '/seller/dashboard.html', admin: '/admin/dashboard.html' }[user?.role] || '/';
}

function renderNavbar(user) {
  const nav = document.getElementById('navbar');
  if (!nav) return;

  const here = location.pathname === '/index.html' ? '/' : location.pathname;
  const links = NAV_LINKS[user ? user.role : 'guest']
    .map(([text, href]) => `<a href="${href}"${href === here ? ' class="active" aria-current="page"' : ''}>${text}</a>`)
    .join('');
  const account = user
    ? `<span>${escapeHtml(user.name)}</span> <span class="badge">${escapeHtml(user.role)}</span>
       <button type="button" class="btn small secondary" id="logout-button">Log out</button>`
    : `<a class="btn small secondary" href="/auth/login.html">Log in</a>
       <a class="btn small" href="/auth/register.html">Create account</a>`;

  nav.innerHTML = `
    <div class="navbar-inner">
      <a class="brand" href="${user ? homeFor(user) : '/'}">${LOGO}<span>Vitrine</span></a>
      <nav class="nav-links" aria-label="Main">${links}</nav>
      <div class="nav-account">${account}</div>
    </div>`;

  const logoutButton = document.getElementById('logout-button');
  if (logoutButton) {
    const logOut = async () => {
      try {
        await api.post('/api/auth/logout');
        location.href = '/';
      } catch (err) {
        toast(err.message || 'Could not log out', 'error');
      }
    };
    logoutButton.addEventListener('click', () => { void logOut(); });
  }
}

// Call first on every page.
//   Public page:     const user = await initPage();            (user is null for guests)
//   Protected page:  const user = await initPage('seller'); if (!user) return;
async function initPage(requiredRole) {
  let user = null;
  try {
    ({ user } = await api.get('/api/auth/me'));
  } catch (err) {
    toast('The server is not responding. Start it with npm start, then reload this page.', 'error');
  }
  renderNavbar(user);

  if (!requiredRole) return user;
  if (!user) { // not logged in: go to the login page, then come back here
    location.href = `/auth/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
    return null;
  }

  const allowedRoles = Array.isArray(requiredRole) ? requiredRole : [requiredRole];
  if (!allowedRoles.includes(user.role)) { // logged in, but the wrong role
    const main = document.querySelector('main');
    if (main) {
      main.innerHTML = `
        <div class="panel empty">
          <h1>This page is for ${escapeHtml(allowedRoles.join(' or '))} accounts</h1>
          <p>You are logged in with a ${escapeHtml(user.role)} account.</p>
          <a class="btn" href="${homeFor(user)}">Go to your home page</a>
        </div>`;
    }
    return null;
  }
  return user;
}

/* ---------- Small helpers used by every member ---------- */

// ALWAYS wrap text from the database with escapeHtml() before putting it into innerHTML (prevents XSS)
function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
}

const money = (amount) => {
  const num = Number(amount);
  return `${Number.isFinite(num) ? num.toFixed(2) : '0.00'} SAR`;
};
const getParam = (name) => new URLSearchParams(location.search).get(name);
const plural = (n, word, words = `${word}s`) => `${n} ${n === 1 ? word : words}`;
const formToObject = (form) => Object.fromEntries(new FormData(form));
const imageSrc = (url) => escapeHtml(url || '/img/placeholder.svg');
const IMG_FALLBACK = `onerror="this.onerror=null;this.src='/img/placeholder.svg'"`; // broken image -> placeholder

// MongoDB dates arrive as ISO text ("2026-12-01T09:30:00.000Z"); show them in the visitor's local time
function formatDate(value) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

// MongoDB ids are 24 characters long; people only need the last 6 ("Order #3fa9c2")
const shortId = (id) => String(id).slice(-6);

// Short message at the bottom of the screen. type = 'success' | 'error'
function toast(message, type = 'success') {
  document.querySelectorAll('.toast').forEach((old) => old.remove());
  const box = document.createElement('div');
  box.className = `toast ${type}`;
  box.setAttribute('role', type === 'error' ? 'alert' : 'status');
  box.textContent = message;
  document.body.appendChild(box);
  setTimeout(() => box.remove(), 4000);
}

// Shown by seller pages when the seller has not created a vitrine yet (API answers 404 NO_VITRINE)
function noVitrineHTML(err) {
  if (err?.code !== 'NO_VITRINE') return `<p class="empty">${escapeHtml(err?.message || 'Error')}</p>`;
  return `<div class="panel empty"><p>Create your vitrine first. It takes one minute.</p>
          <a class="btn" href="/seller/vitrine.html">Create my vitrine</a></div>`;
}

/* ---------- Dashboard pieces (admin dashboard + seller dashboard) ---------- */

function statHTML(value, label, note = '') {
  return `<div class="stat"><div class="value">${value}</div><div class="label">${label}</div>
          ${note ? `<div class="note">${note}</div>` : ''}</div>`;
}

// { pending: 2, accepted: 0, ready: 1, completed: 4 }  ->  one bar per status
function statusBarsHTML(byStatus) {
  const max = Math.max(1, ...Object.values(byStatus));
  return `<div class="bars">${Object.entries(byStatus).map(([status, n]) => `
    <div class="bar-row" title="${plural(n, 'order')} ${escapeHtml(status)}">
      <span><span class="badge ${escapeHtml(status)}">${escapeHtml(status)}</span></span>
      <div class="bar-track"><div class="bar-fill" style="width:${(n / max) * 100}%"></div></div>
      <span class="num">${n}</span>
    </div>`).join('')}</div>`;
}
