// Member 1: login (FR1)

// Only follow ?next= links that stay on this site
function safeNext() {
  const next = getParam('next');
  return next && next.startsWith('/') && !next.startsWith('//') && !next.startsWith('/\\')
    ? next
    : null;
}

async function main() {
  const user = await initPage();
  if (user) { // already logged in
    location.href = homeFor(user);
    return;
  }

  const form = document.getElementById('login-form');
  const onSubmit = async (event) => {
    event.preventDefault();
    const errorBox = document.getElementById('form-error');
    errorBox.textContent = '';
    try {
      const { user: loggedIn } = await api.post('/api/auth/login', formToObject(form));
      location.href = safeNext() || homeFor(loggedIn);
    } catch (err) {
      errorBox.textContent = err.message; // e.g. 401 "Wrong email or password"
    }
  };
  form.addEventListener('submit', (event) => { void onSubmit(event); });

  document.querySelectorAll('[data-email]').forEach((button) => {
    button.addEventListener('click', () => {
      form.elements.email.value = button.dataset.email;
      form.elements.password.value = button.dataset.password;
    });
  });
}

void main();
