// Member 2: create, rename and delete the categories of my vitrine (FR3)
async function main() {
  const user = await initPage('seller');
  if (!user) return;
  document.getElementById('category-form').addEventListener('submit', addCategory);
  load();
}

async function load() {
  const box = document.getElementById('categories');
  let categories;
  try {
    categories = await api.get('/api/seller/categories');
  } catch (err) {
    box.innerHTML = noVitrineHTML(err);
    return;
  }
  if (!categories.length) {
    box.innerHTML = '<p class="empty">No categories yet. Add your first one with the form.</p>';
    return;
  }

  box.innerHTML = `
    <div class="table-wrap">
      <table>
        <thead><tr><th>Name</th><th class="num">Products</th><th><span class="visually-hidden">Actions</span></th></tr></thead>
        <tbody>${categories.map((c) => `
          <tr>
            <td>${escapeHtml(c.name)}</td>
            <td class="num">${c.product_count}</td>
            <td class="actions-cell">
              <button type="button" class="btn small secondary" data-rename="${c.id}" data-name="${escapeHtml(c.name)}">Rename</button>
              <button type="button" class="btn small danger" data-delete="${c.id}">Delete</button>
            </td>
          </tr>`).join('')}</tbody>
      </table>
    </div>`;

  box.querySelectorAll('[data-rename]').forEach((b) => b.addEventListener('click', () => rename(b.dataset.rename, b.dataset.name)));
  box.querySelectorAll('[data-delete]').forEach((b) => b.addEventListener('click', () => remove(b.dataset.delete)));
}

async function addCategory(event) {
  event.preventDefault();
  const form = event.target;
  const errorBox = document.getElementById('form-error');
  errorBox.textContent = '';
  try {
    await api.post('/api/seller/categories', formToObject(form));
    form.reset();
    toast('Category added');
    load();
  } catch (err) {
    errorBox.textContent = err.message; // e.g. 409 "You already have a category with this name"
  }
}

async function rename(id, oldName) {
  const name = prompt('New name for this category:', oldName);
  if (name === null) return; // cancelled
  try {
    await api.put(`/api/seller/categories/${id}`, { name });
    toast('Category renamed');
    load();
  } catch (err) {
    toast(err.message, 'error');
  }
}

async function remove(id) {
  if (!confirm('Delete this category?')) return;
  try {
    await api.del(`/api/seller/categories/${id}`);
    toast('Category deleted');
    load();
  } catch (err) {
    toast(err.message, 'error'); // 409 when the category still has products
  }
}

main();
