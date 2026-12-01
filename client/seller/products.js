// Member 2: add, edit and delete the products/services of my vitrine (FR4)
let products = [];
let editingId = null; // null = the form adds a new product

async function main() {
  const user = await initPage('seller');
  if (!user) return;

  const form = document.getElementById('product-form');
  let categories;
  try {
    categories = await api.get('/api/seller/categories');
  } catch (err) {
    document.querySelector('main .split').innerHTML = noVitrineHTML(err);
    return;
  }

  if (!categories.length) {
    form.innerHTML = `<h2>New product</h2><p>Add a category first: every product belongs to one category.</p>
                      <a class="btn" href="/seller/categories.html">Add a category</a>`;
  } else {
    form.elements.category_id.innerHTML = categories
      .map((c) => `<option value="${c.id}">${escapeHtml(c.name)}</option>`).join('');
    form.addEventListener('submit', save);
    form.elements.image_url.addEventListener('input', updatePreview);
    document.getElementById('cancel-edit').addEventListener('click', stopEditing);
  }
  load();
}

async function load() {
  products = await api.get('/api/seller/products');
  const box = document.getElementById('products');
  if (!products.length) {
    box.innerHTML = '<p class="empty">No products yet. Add your first one with the form.</p>';
    return;
  }

  box.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Product</th><th>Category</th><th class="num">Price</th><th>Status</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
        <tbody>${products.map((p) => `
          <tr>
            <td><div class="row nowrap"><img class="thumb" src="${imageSrc(p.image_url)}" alt="" ${IMG_FALLBACK}>${escapeHtml(p.name)}</div></td>
            <td>${escapeHtml(p.category_name)}</td>
            <td class="num">${money(p.price)}</td>
            <td><span class="badge ${p.is_available ? 'available' : 'unavailable'}">${p.is_available ? 'available' : 'unavailable'}</span></td>
            <td class="actions-cell">
              <button type="button" class="btn small secondary" data-edit="${p.id}">Edit</button>
              <button type="button" class="btn small danger" data-delete="${p.id}">Delete</button>
            </td>
          </tr>`).join('')}</tbody>
      </table>
    </div>`;

  box.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => startEditing(Number(b.dataset.edit))));
  box.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => remove(Number(b.dataset.delete))));
}

// The form as JSON for the API (the checkbox becomes 1 or 0)
function productFromForm(form) {
  const data = formToObject(form);
  data.is_available = form.elements.is_available.checked ? 1 : 0;
  return data;
}

async function save(event) {
  event.preventDefault();
  const form = event.target;
  const errorBox = document.getElementById('form-error');
  errorBox.textContent = '';
  try {
    if (editingId) {
      await api.put(`/api/seller/products/${editingId}`, productFromForm(form));
      toast('Product updated');
    } else {
      await api.post('/api/seller/products', productFromForm(form));
      toast('Product added');
    }
    stopEditing();
    load();
  } catch (err) {
    errorBox.textContent = err.message; // e.g. 400 "Price must be a number of 0 or more"
  }
}

function startEditing(id) {
  const p = products.find((x) => x.id === id);
  const form = document.getElementById('product-form');
  editingId = id;
  ['name', 'category_id', 'price', 'description', 'image_url'].forEach((field) => {
    form.elements[field].value = p[field] ?? '';
  });
  form.elements.is_available.checked = Boolean(p.is_available);
  document.getElementById('form-title').textContent = `Edit: ${p.name}`;
  document.getElementById('save-button').textContent = 'Save changes';
  document.getElementById('cancel-edit').hidden = false;
  updatePreview();
  form.elements.name.focus();
}

function stopEditing() {
  const form = document.getElementById('product-form');
  editingId = null;
  form.reset();
  document.getElementById('form-title').textContent = 'New product';
  document.getElementById('save-button').textContent = 'Add product';
  document.getElementById('cancel-edit').hidden = true;
  document.getElementById('form-error').textContent = '';
  updatePreview();
}

function updatePreview() {
  const url = document.getElementById('product-form').elements.image_url.value.trim();
  const img = document.getElementById('image-preview');
  img.onerror = () => { img.onerror = null; img.src = '/img/placeholder.svg'; };
  img.src = url || '/img/placeholder.svg';
}

async function remove(id) {
  const p = products.find((x) => x.id === id);
  if (!confirm(`Delete "${p.name}"? Past orders keep their own copy of its name and price.`)) return;
  try {
    await api.del(`/api/seller/products/${id}`);
    toast('Product deleted');
    if (editingId === id) stopEditing();
    load();
  } catch (err) {
    toast(err.message, 'error');
  }
}

main();
