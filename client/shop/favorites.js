// Member 3: my saved products, view and remove (FR7) · design screen 07
let products = [];

async function main() {
  const user = await initPage('customer');
  if (!user) return;
  renderShopFooter();

  // the heart and the "Remove from favorites" button both remove the product from this list
  const onClick = async (event) => {
    const button = event.target.closest('[data-fav], [data-remove]');
    if (!button) return;
    const id = button.dataset.fav || button.dataset.remove;
    button.disabled = true;
    try {
      await api.del(`/api/favorites/${encodeURIComponent(id)}`);
      products = products.filter((p) => p.id !== id);
      toast('Removed from favorites');
      render();
    } catch (err) {
      button.disabled = false;
      toast(err.message, 'error');
    }
  };
  document.getElementById('favorites').addEventListener('click', (event) => { void onClick(event); });

  try {
    products = await api.get('/api/favorites');
    render();
  } catch (err) {
    document.getElementById('favorites').innerHTML = `<div class="card empty-box" style="grid-column:1/-1"><p>${escapeHtml(err.message)}</p></div>`;
  }
}

function render() {
  const vitrineCount = new Set(products.map((p) => p.vitrineId)).size;
  document.getElementById('summary').textContent = products.length
    ? `${plural(products.length, 'saved product')} from ${plural(vitrineCount, 'vitrine')}` : '';

  const box = document.getElementById('favorites');
  box.innerHTML = products.length
    ? products.map((p) => productCardHTML(p, { showVitrine: true, favorite: true, remove: true })).join('')
    : `<div class="card empty-box" style="grid-column:1/-1">
         <h2 style="font-size:15px;font-weight:600">Nothing saved yet</h2>
         <p class="muted">Tap the heart on any product to keep it here for later.</p>
         <a class="btn btn-p" href="/">Browse vitrines</a></div>`;
}

void main();
