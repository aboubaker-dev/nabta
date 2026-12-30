// Loaded first, so the page never flashes in the wrong color
const savedTheme = localStorage.getItem('theme');
const systemIsDark = matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.dataset.theme = savedTheme || (systemIsDark ? 'dark' : 'light');

function changeTheme() {
  const theme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = theme;
  localStorage.setItem('theme', theme);
}
