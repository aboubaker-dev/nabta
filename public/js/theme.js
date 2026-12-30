// Nabta is a phone app: a computer goes to the page with the QR code
const isComputer = matchMedia('(min-width: 900px) and (hover: hover) and (pointer: fine)').matches;
const onPcPage = location.pathname.endsWith('/pc.html');
if (isComputer && !onPcPage) location.replace('pc.html');
if (!isComputer && onPcPage) location.replace('index.html');

// The first time, we explain what Nabta does
const seenWelcome = localStorage.getItem('welcome');
if (!isComputer && !seenWelcome && !location.pathname.endsWith('/welcome.html')) location.replace('welcome.html');

// Loaded first, so the page never flashes in the wrong color
const savedTheme = localStorage.getItem('theme');
const systemIsDark = matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.dataset.theme = savedTheme || (systemIsDark ? 'dark' : 'light');

function changeTheme() {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('theme', theme);
}
