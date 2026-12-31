const form = document.getElementById('form');
const message = document.getElementById('message');
const submit = document.getElementById('submit');
const nameInput = document.getElementById('name');
const password = document.getElementById('password');
const loginTab = document.getElementById('loginTab');
const registerTab = document.getElementById('registerTab');
const eye = document.getElementById('eye');
let isRegister = false;
const flower = startFlower(document.getElementById('flower'), { mood: 'healthy', size: 1.15, y: -0.04 });

function choose(register) {
  isRegister = register;
  flower.set({ mood: register ? 'soil_issue' : 'healthy', turnY: register ? 0.5 : -0.35 });
  form.classList.toggle('register', register);
  loginTab.setAttribute('aria-pressed', !register);
  registerTab.setAttribute('aria-pressed', register);
  document.getElementById('title').textContent = register ? t('Grow with Nabta') : t('Welcome back');
  submit.textContent = register ? t('Create my account') : t('Login');
  password.placeholder = register ? t('Password (6 or more)') : t('Password');
  password.autocomplete = register ? 'new-password' : 'current-password';
  nameInput.required = register;
  message.textContent = '';
}

loginTab.addEventListener('click', () => choose(false));
registerTab.addEventListener('click', () => choose(true));
// after the first messages, a new user goes directly to "Sign up"
if (location.hash === '#signup') choose(true);

eye.addEventListener('click', function () {
  const show = password.type === 'password';
  password.type = show ? 'text' : 'password';
  eye.setAttribute('aria-pressed', show);
});

// when the keyboard of the phone closes, the page goes back to its place
form.addEventListener('focusout', () => scrollTo(0, 0));

form.addEventListener('submit', async function (event) {
  event.preventDefault();
  message.textContent = '';
  submit.disabled = true;

  const user = {
    email: document.getElementById('email').value,
    password: password.value
  };
  if (isRegister) user.name = nameInput.value;

  try {
    const data = await api(isRegister ? '/auth/register' : '/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user)
    });
    localStorage.setItem('token', data.token);
    location.href = 'index.html';
  } catch (error) {
    submit.disabled = false;
    if (error.status === 404) message.textContent = t('This email is not registered. Press Sign up.');
    else if (error.status === 401) message.textContent = t('Wrong password.');
    else if (error.status === 409) message.textContent = t('This email is already used.');
    else if (error.status === 429) message.textContent = t('Too many tries. Wait 15 minutes.');
    else if (error.status === 400) message.textContent = t('Please check your information.');
    else message.textContent = t('Server error. Try again later.');
  }
});
