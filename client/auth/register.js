// Member 1: registration (FR1). The new account is logged in straight away.
async function main() {
  const user = await initPage();
  if (user) {
    location.href = homeFor(user);
    return;
  }

  const form = document.getElementById('register-form');
  const onSubmit = async (event) => {
    event.preventDefault();
    const errorBox = document.getElementById('form-error');
    errorBox.textContent = '';
    try {
      const { user: created } = await api.post('/api/auth/register', formToObject(form));
      location.href = created.role === 'seller' ? '/seller/vitrine.html' : '/';
    } catch (err) {
      errorBox.textContent = err.message; // e.g. 409 "This email is already registered"
    }
  };
  form.addEventListener('submit', (event) => { void onSubmit(event); });
}

void main();
