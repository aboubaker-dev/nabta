const form = document.getElementById('form');
const message = document.getElementById('message');
const nameInput = document.getElementById('name');
let isRegister = false;

document.getElementById('switch').addEventListener('click', function () {
  isRegister = !isRegister;
  document.getElementById('title').textContent = isRegister ? 'Create an account' : 'Welcome back';
  document.getElementById('submit').textContent = isRegister ? 'Register' : 'Login';
  this.textContent = isRegister ? 'I already have an account' : 'Create an account';
  document.getElementById('nameField').hidden = !isRegister;
  nameInput.required = isRegister;
  message.textContent = '';
});

form.addEventListener('submit', async function (event) {
  event.preventDefault();
  message.textContent = '';

  const user = {
    email: document.getElementById('email').value,
    password: document.getElementById('password').value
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
    if (error.status === 404) message.textContent = 'This email is not registered. Create an account first.';
    else if (error.status === 401) message.textContent = 'Wrong password.';
    else if (error.status === 409) message.textContent = 'This email is already used.';
    else if (error.status === 400) message.textContent = 'Please check your information.';
    else message.textContent = 'Server error. Try again later.';
  }
});
