// Member 2: screen 24, the list of my products/services (FR4). Adding and editing happen on product-form.html.
const AVAILABLE = `<span class="ok"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"></path></svg>Available</span>`;
const UNAVAILABLE = `<span class="na"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"
  stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"></circle><path d="M5.6 5.6l12.8 12.8"></path></svg>Unavailable</span>`;

async function main() {
  const ctx = await initSellerPage('products');
  if (!ctx) return;
  void load();
}

async function load() {
  const products = await api.get('/api/seller/products'); // [{ ...product, categoryName }]
  const categoryCount = new Set(products.map((p) => p.categoryId)).size;
  document.getElementById('summary').textContent = products.length
    ? `${plural(products.length, 'product')} in ${plural(categoryCount, 'category', 'categories')}`
    : 'Nothing listed yet';

  const box = document.getElementById('products');
  if (!products.length) {
    box.innerHTML = `<div style="padding:24px;display:flex;flex-direction:column;gap:12px;align-items:flex-start">
      <p>Add your first product or service. Make sure you have a category first.</p>
      <a class="btn btn-p" href="/seller/product-form.html">Add product</a></div>`;
    return;
  }

  box.innerHTML = `
    <table>
      <thead><tr><th scope="col">Product</th><th scope="col">Category</th><th scope="col" style="text-align:right">Price</th>
        <th scope="col">Availability</th><th scope="col"><span class="sr">Actions</span></th></tr></thead>
      <tbody>${products.map((p) => `
        <tr>
          <td><span style="display:inline-flex;align-items:center;gap:12px">
            <img src="${imageSrc(p.image)}" alt="" ${IMG_FALLBACK}
                 style="width:44px;height:44px;border-radius:6px;object-fit:cover;${p.availabilityStatus === 'available' ? '' : 'opacity:.55'}">
            <span style="font-weight:500">${escapeHtml(p.name)}</span></span></td>
          <td data-label="Category">${escapeHtml(p.categoryName)}</td>
          <td data-label="Price" class="num" style="text-align:right;font-weight:600">${sar(p.price)}</td>
          <td data-label="Availability">${p.availabilityStatus === 'available' ? AVAILABLE : UNAVAILABLE}</td>
          <td style="text-align:right;white-space:nowrap">
            <a class="btn btn-sm" href="/seller/product-form.html?id=${p.id}">Edit</a>
            <button class="btn btn-sm btn-ghost" type="button" style="color:#5F6368" data-delete="${p.id}" data-name="${escapeHtml(p.name)}">Delete</button>
          </td>
        </tr>`).join('')}</tbody>
    </table>`;

  box.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => { void remove(b.dataset.delete, b.dataset.name); }));
}

async function remove(id, name) {
  if (!confirm(`Delete "${name}"? This can’t be undone.`)) return;
  try {
    await api.del(`/api/seller/products/${id}`); // 204 No Content
    toast('Product deleted');
    void load();
  } catch (err) {
    toast(err.message, 'error');
  }
}

void main();
