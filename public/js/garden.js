// The phone page: choose a color, write your name, and the flower grows on the big screen
translatePage();
listenLangButton();

// for each color: the page, the text, and the petals from the outside to the middle
const colors = {
  pink: { back: '#ffc3d6', ink: '#4a0c2a', petals: ['#ff5c93', '#f03a78', '#d81d5e', '#a50d43'] },
  red: { back: '#ffc9bd', ink: '#4c0b08', petals: ['#f2473a', '#d92b24', '#b51517', '#7d0a0f'] },
  orange: { back: '#ffd9ad', ink: '#4a2003', petals: ['#ff9440', '#fb7a1e', '#e25c09', '#ad3f04'] },
  yellow: { back: '#fff0a8', ink: '#403000', petals: ['#ffd02e', '#f8b90c', '#e09a00', '#a96c00'] },
  white: { back: '#cfe8d8', ink: '#10301f', petals: ['#ffffff', '#fff3f0', '#ffe0dc', '#f3b9b8'] },
  purple: { back: '#ddccff', ink: '#260f52', petals: ['#a56bff', '#8b48f0', '#6d2bd2', '#47159a'] }
};
let color = 'pink';

const flower = document.getElementById('flower');
const form = document.getElementById('form');
const nameInput = document.getElementById('name');
const message = document.getElementById('message');
const plant = document.getElementById('plant');

// a dahlia: 7 circles of petals, one over the other
function drawFlower() {
  const petals = colors[color].petals;
  let html = '';
  for (let circle = 0; circle < 7; circle++) {
    const count = 20 - circle * 2, long = 96 - circle * 13, wide = 15 - circle * 1.4;
    for (let i = 0; i < count; i++) {
      const fill = petals[Math.min(3, Math.floor(circle / 7 * 4) + (i % 2 && circle < 6 ? 1 : 0))];
      html += `<path fill="${fill}" transform="rotate(${(i + circle * 0.5) * 360 / count})" d="M0 0C${-wide} ${-long * 0.45} ${-wide} ${-long * 0.8} 0 ${-long}C${wide} ${-long * 0.8} ${wide} ${-long * 0.45} 0 0Z"/>`;
    }
  }
  flower.innerHTML = `<svg viewBox="-100 -100 200 200">${html}</svg>`;
}

function choose(name) {
  color = name;
  document.documentElement.style.setProperty('--back', colors[name].back);
  document.documentElement.style.setProperty('--ink', colors[name].ink);
  document.querySelectorAll('#colors button').forEach(button => button.setAttribute('aria-pressed', button.dataset.color === name));
  drawFlower();
}

for (const name of Object.keys(colors)) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.color = name;
  button.style.setProperty('--c', colors[name].petals[0]);
  button.setAttribute('aria-label', t(name));
  button.addEventListener('click', () => choose(name));
  document.getElementById('colors').append(button);
}
choose('pink');

form.addEventListener('submit', async function (event) {
  event.preventDefault();
  message.textContent = '';
  plant.disabled = true;
  try {
    const res = await fetch('/api/flowers', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nameInput.value, color })
    });
    if (!res.ok) throw new Error();
    nameInput.blur();
    form.hidden = true;
    flower.classList.add('gone');
    setTimeout(() => {
      flower.hidden = true;
      document.getElementById('done').hidden = false;
    }, calm ? 0 : 1100);
  } catch (error) {
    message.textContent = t('It did not work. Check your connection and try again.');
  }
  plant.disabled = false;
});

document.getElementById('more').addEventListener('click', function () {
  document.getElementById('done').hidden = true;
  form.hidden = flower.hidden = false;
  flower.className = 'flower back';
  nameInput.value = '';
});
