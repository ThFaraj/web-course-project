// Member 2: screen 25, one form for BOTH adding and editing a product (FR4).
//   no ?id=  -> "Add product":  POST /api/seller/products
//   ?id=5    -> "Edit product": GET /api/seller/products/5 to fill the form, then PUT /api/seller/products/5
const productId = getParam('id'); // a 24-character MongoDB id, or null

async function main() {
  const ctx = await initSellerPage('products');
  if (!ctx) return;

  const form = document.getElementById('product-form');
  const categories = await api.get('/api/seller/categories');
  if (!categories.length) { // a product needs a category, so send the seller there first
    form.outerHTML = `<section class="card" style="padding:28px;display:flex;flex-direction:column;gap:12px;max-width:560px">
      <p>Every product belongs to a category. Add a category first.</p>
      <a class="btn btn-p" href="/seller/categories.html" style="align-self:flex-start">Add a category</a></section>`;
    return;
  }
  form.elements.categoryId.innerHTML = categories
    .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');

  if (productId) {
    try {
      const product = await api.get(`/api/seller/products/${productId}`); // 404 if it is not MY product
      fillForm(form, product);
    } catch (err) {
      toast(err.message, 'error');
      setTimeout(() => { location.href = '/seller/products.html'; }, 1200);
      return;
    }
    document.title = 'Edit product – Vitrine';
    document.getElementById('crumb').textContent = 'Edit product';
    document.getElementById('title').textContent = 'Edit product';
    document.getElementById('save').textContent = 'Save changes';
    const deleteButton = document.getElementById('delete');
    deleteButton.hidden = false;
    deleteButton.addEventListener('click', () => { void removeProduct(); });
  }

  wireRadioCards(document.getElementById('availability'));
  wirePreview(form.elements.image, document.getElementById('image-preview'));
  form.addEventListener('submit', (event) => { void save(event); });
}

function fillForm(form, p) {
  ['name', 'description', 'categoryId', 'price', 'image'].forEach((field) => {
    form.elements[field].value = p[field] ?? '';
  });
  form.querySelector(`input[name="availabilityStatus"][value="${p.availabilityStatus}"]`).checked = true;
}

async function save(event) {
  event.preventDefault();
  const form = event.target;
  const errorBox = document.getElementById('form-error');
  errorBox.textContent = '';
  const data = formToObject(form); // { name, description, categoryId, price, availabilityStatus, image }
  try {
    if (productId) await api.put(`/api/seller/products/${productId}`, data); // full update
    else await api.post('/api/seller/products', data);                      // 201 Created
    location.href = '/seller/products.html';
  } catch (err) {
    errorBox.textContent = err.message; // e.g. 400 "Price must be a number of 0 or more"
  }
}

async function removeProduct() {
  if (!confirm('Delete this product? This can’t be undone. (Products that are in past requests can only be marked unavailable.)')) return;
  try {
    await api.del(`/api/seller/products/${productId}`); // 204 No Content
    location.href = '/seller/products.html';
  } catch (err) {
    toast(err.message, 'error');
  }
}

void main();
