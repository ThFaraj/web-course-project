// Member 2: screen 26, create, rename and delete the categories of my vitrine (FR3)
async function main() {
  const ctx = await initSellerPage('categories');
  if (!ctx) return;
  document.getElementById('category-form').addEventListener('submit', (event) => { void addCategory(event); });
  void load();
}

async function load() {
  const box = document.getElementById('categories');
  const categories = await api.get('/api/seller/categories'); // [{ id, name, productCount }]

  if (!categories.length) {
    box.innerHTML = '<p class="muted" style="padding:20px">No categories yet. Add your first one with the form.</p>';
    return;
  }

  box.innerHTML = `
    <table>
      <thead><tr><th scope="col">Category</th><th scope="col">Products</th><th scope="col"><span class="sr">Actions</span></th></tr></thead>
      <tbody>${categories.map((c) => `
        <tr>
          <td><span style="font-weight:500">${escapeHtml(c.name)}</span>
            ${c.description ? `<br><span class="hint">${escapeHtml(c.description)}</span>` : ''}</td>
          <td data-label="Products" class="num">${plural(c.productCount, 'product')}</td>
          <td style="text-align:right;white-space:nowrap">
            <button class="btn btn-sm" type="button" data-rename="${c.id}" data-name="${escapeHtml(c.name)}" data-description="${escapeHtml(c.description || '')}">Rename</button>
            <button class="btn btn-sm btn-ghost" type="button" style="color:#5F6368" data-delete="${c.id}" data-name="${escapeHtml(c.name)}">Delete</button>
          </td>
        </tr>`).join('')}</tbody>
    </table>`;

  box.querySelectorAll('[data-rename]').forEach((b) => b.addEventListener('click', () => { void rename(b.dataset.rename, b.dataset.name, b.dataset.description); }));
  box.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => { void remove(b.dataset.delete, b.dataset.name); }));
}

async function addCategory(event) {
  event.preventDefault();
  const form = event.target;
  const errorBox = document.getElementById('form-error');
  errorBox.textContent = '';
  try {
    await api.post('/api/seller/categories', formToObject(form)); // 201 Created
    toast(`Category "${form.elements.name.value.trim()}" added`);
    form.reset();
    void load();
  } catch (err) {
    errorBox.textContent = err.message; // 400 empty name, 409 "You already have a category with this name"
  }
}

async function rename(id, oldName, description) {
  const name = prompt('New name for this category:', oldName);
  if (name === null || name.trim() === oldName) return; // cancelled or unchanged
  try {
    await api.put(`/api/seller/categories/${id}`, { name, description }); // PUT = full update: keep the description
    toast('Category renamed');
    void load();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function remove(id, name) {
  if (!confirm(`Delete the category "${name}"?`)) return;
  try {
    await api.del(`/api/seller/categories/${id}`); // 204 No Content
    toast('Category deleted');
    void load();
  } catch (err) {
    toast(err.message, 'error'); // 409 while the category still has products
  }
}

void main();
