// Member 2: create or edit my vitrine (FR2). A seller can only manage their own vitrine.
const FIELDS = ['name', 'description', 'logo_url', 'contact_phone', 'contact_email', 'status'];
let hasVitrine = false;

async function main() {
  const user = await initPage('seller');
  if (!user) return;

  const form = document.getElementById('vitrine-form');
  try {
    const vitrine = await api.get('/api/seller/vitrine');
    hasVitrine = true;
    FIELDS.forEach((field) => { form.elements[field].value = vitrine[field] || ''; });
    document.getElementById('save-button').textContent = 'Save changes';
  } catch (err) {
    if (err.status !== 404) toast(err.message, 'error'); // 404 = no vitrine yet: keep the empty form
    document.getElementById('subtitle').textContent = 'Create your vitrine. This is what customers will see.';
  }
  if (!form.elements.status.value) form.elements.status.value = 'active';

  form.addEventListener('input', () => renderPreview(form));
  form.addEventListener('submit', (event) => save(event, form));
  renderPreview(form);
}

function renderPreview(form) {
  const v = formToObject(form);
  document.getElementById('preview').innerHTML = `
    <div class="vitrine-card">
      <div class="window"><img src="${imageSrc(v.logo_url)}" alt="" ${IMG_FALLBACK}></div>
      <h3>${escapeHtml(v.name || 'Your vitrine name')}</h3>
      <p class="muted small">${escapeHtml(v.description || 'A short line about what you sell.')}</p>
      <span class="badge ${v.status}">${v.status}</span>
    </div>`;
}

async function save(event, form) {
  event.preventDefault();
  const errorBox = document.getElementById('form-error');
  errorBox.textContent = '';
  try {
    if (hasVitrine) {
      await api.put('/api/seller/vitrine', formToObject(form));
      toast('Vitrine saved');
    } else {
      await api.post('/api/seller/vitrine', formToObject(form));
      hasVitrine = true;
      document.getElementById('save-button').textContent = 'Save changes';
      toast('Vitrine created. Next, add your categories.');
    }
  } catch (err) {
    errorBox.textContent = err.message; // e.g. 400 "Vitrine name is required"
  }
}

main();
