// Member 3: my favorites, view and remove (FR7)
async function main() {
  const user = await initPage('customer');
  if (!user) return;
  load();
}

async function load() {
  const box = document.getElementById('favorites');
  const products = await api.get('/api/favorites');

  if (!products.length) {
    box.className = '';
    box.innerHTML = `<div class="panel empty"><p>Nothing saved yet. Open a product and choose Save to favorites.</p>
                     <a class="btn" href="/shop/search.html">Browse products</a></div>`;
    return;
  }

  box.className = 'grid';
  box.innerHTML = products.map((p) => productCardHTML(p,
    `<button type="button" class="btn small secondary" data-remove="${p.id}">Remove</button>`)).join('');

  box.querySelectorAll('[data-remove]').forEach((button) => button.addEventListener('click', async () => {
    try {
      await api.del(`/api/favorites/${button.dataset.remove}`);
      toast('Removed from favorites');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  }));
}

main();
