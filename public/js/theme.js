// Loaded first: the right page and the right colors, before anything is drawn

// Nabta is a phone app: a computer goes to the page with the QR code
const isComputer = matchMedia('(min-width: 900px) and (hover: hover) and (pointer: fine)').matches;
const thisPage = location.pathname.split('/').pop() || 'index.html';

function findPage() {
  if (isComputer) return 'pc.html';
  if (thisPage === 'pc.html') return 'index.html';
  if (thisPage === 'garden.html') return thisPage; // open to everybody, without an account
  // the first time, we explain what Nabta does
  if (!localStorage.getItem('welcome')) return 'welcome.html';
  if (!localStorage.getItem('token') && !['login.html', 'welcome.html'].includes(thisPage)) return 'login.html';
  return thisPage;
}

const goodPage = findPage();
const isLeaving = goodPage !== thisPage;
if (isLeaving) location.replace(goodPage);

const savedTheme = localStorage.getItem('theme');
const systemIsDark = matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.dataset.theme = savedTheme || (systemIsDark ? 'dark' : 'light');

function changeTheme() {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('theme', theme);
}

// The little plant that says hello, once each time the app is opened (js/hello.js)
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const sayHello = !isComputer && !calm && !sessionStorage.getItem('hello');
if (sayHello || isLeaving) document.documentElement.classList.add('opening');
