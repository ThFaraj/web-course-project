// Member 2: screen 20, create your vitrine (FR2).
// Only reachable while the seller has NO vitrine (the guard sends everyone else to the dashboard).
async function main() {
  const ctx = await initSellerPage(null, { needsVitrine: false });
  if (!ctx) return;

  const form = document.getElementById('vitrine-form');
  wirePreview(form.elements.logo, document.getElementById('logo-preview'));

  const onSubmit = async (event) => {
    event.preventDefault();
    const errorBox = document.getElementById('form-error');
    errorBox.textContent = '';
    try {
      // POST /api/seller/vitrine -> 201 Created (409 if this seller already has one)
      await api.post('/api/seller/vitrine', { ...formToObject(form), status: 'active' });
      location.href = '/seller/dashboard.html?welcome=1';
    } catch (err) {
      errorBox.textContent = err.message; // e.g. 400 "Vitrine name is required"
    }
  };
  form.addEventListener('submit', (event) => { void onSubmit(event); });
}

void main();
