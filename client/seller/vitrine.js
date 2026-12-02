// Member 2: screen 27, vitrine settings (FR2). A seller can only edit their OWN vitrine:
// the server finds it from the session (no vitrine id is ever sent from the browser).
const FIELDS = ['name', 'description', 'logo', 'contactInfo'];
let saved; // the vitrine as it is in the database (used by "Discard changes")

async function main() {
  const ctx = await initSellerPage('settings');
  if (!ctx) return;
  saved = ctx.vitrine;

  const form = document.getElementById('vitrine-form');
  document.getElementById('view-link').href = `/shop/vitrine.html?id=${saved.id}`;
  fillForm(form, saved);
  wireRadioCards(document.getElementById('status-cards'));
  wirePreview(form.elements.logo, document.getElementById('logo-preview'));

  document.getElementById('discard').addEventListener('click', () => {
    fillForm(form, saved);
    form.elements.logo.dispatchEvent(new Event('input')); // refresh the preview
    form.dispatchEvent(new Event('change'));                  // refresh the radio cards
    document.getElementById('form-error').textContent = '';
  });

  const onSubmit = async (event) => {
    event.preventDefault();
    const errorBox = document.getElementById('form-error');
    errorBox.textContent = '';
    try {
      // PUT = full update: every field is sent, even the ones that did not change
      saved = await api.put('/api/seller/vitrine', formToObject(form));
      toast('Vitrine saved');
    } catch (err) {
      errorBox.textContent = err.message; // e.g. 400 "Contact email is not valid"
    }
  };
  form.addEventListener('submit', (event) => { void onSubmit(event); });
}

function fillForm(form, vitrine) {
  FIELDS.forEach((field) => { form.elements[field].value = vitrine[field] || ''; });
  form.querySelector(`input[name="status"][value="${vitrine.status}"]`).checked = true;
}

void main();
