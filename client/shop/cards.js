// Member 3: card templates shared by the storefront pages.

// A vitrine drawn as a shop window (home page)
function vitrineCardHTML(v) {
  return `
    <a class="vitrine-card" href="/shop/vitrine.html?id=${v.id}">
      <div class="window"><img src="${imageSrc(v.logo)}" alt="" ${IMG_FALLBACK}></div>
      <h3>${escapeHtml(v.name)}</h3>
      <p class="muted small">${escapeHtml(v.description || '')}</p>
      <p class="small">${plural(v.productCount, 'item')}</p>
    </a>`;
}

// A product or service (vitrine page, search results, favorites).
// actionsHTML = optional buttons under the card (favorites page uses it for "Remove").
function productCardHTML(p, actionsHTML = '') {
  const where = [p.vitrineName, p.categoryName].filter(Boolean).map(escapeHtml).join(', ');
  return `
    <article class="product-card">
      <a class="cover" href="/shop/product.html?id=${p.id}">
        <img src="${imageSrc(p.image)}" alt="" loading="lazy" ${IMG_FALLBACK}>
        <div class="body">
          <h3>${escapeHtml(p.name)}</h3>
          ${where ? `<p class="muted small">${where}</p>` : ''}
          <span class="price">${money(p.price)}</span>
          ${p.availabilityStatus === 'available' ? '' : '<span class="badge unavailable">unavailable</span>'}
        </div>
      </a>
      ${actionsHTML ? `<div class="actions">${actionsHTML}</div>` : ''}
    </article>`;
}
