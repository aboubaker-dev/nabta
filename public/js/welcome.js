// The 3 messages of the first visit
translatePage();
listenLangButton();
const welcome = document.getElementById('welcome');
const words = document.getElementById('words').children;
const dots = document.getElementById('dots').children;
const next = document.getElementById('next');
let step = 0;

// the same flower tells the story: it is sick, Nabta looks inside, then it comes back
const story = [
  { mood: 'thirsty', life: 0.22, size: 1.08, y: -0.19, turnX: 0.3, turnY: -0.4, frame: null },
  { mood: 'xray', life: 0.3, size: 0.98, y: -0.2, turnX: 0.55, turnY: 0.55, frame: document.querySelector('.frame') },
  { mood: 'healthy', life: 1, size: 1.12, y: -0.25, turnX: 0.15, turnY: 0.1, frame: null }
];
const flower = startFlower(document.getElementById('flower'), story[0]);

function show(number) {
  step = Math.max(0, Math.min(number, words.length - 1));
  welcome.dataset.step = step;
  if (step === 2) flower.water();
  flower.set(story[step]);
  for (let i = 0; i < words.length; i++) {
    words[i].classList.toggle('on', i === step);
    dots[i].classList.toggle('on', i === step);
  }
  next.textContent = step === words.length - 1 ? t('Start') : t('Next');
}

function finish() {
  localStorage.setItem('welcome', 'seen');
  location.href = localStorage.getItem('token') ? 'index.html' : 'login.html#signup';
}

next.addEventListener('click', () => step === words.length - 1 ? finish() : show(step + 1));
document.getElementById('skip').addEventListener('click', finish);

// slide with the finger
let startX = 0;
welcome.addEventListener('touchstart', event => { startX = event.touches[0].clientX; }, { passive: true });
welcome.addEventListener('touchend', event => {
  const move = event.changedTouches[0].clientX - startX;
  if (Math.abs(move) > 50) show(step + (move < 0 === (lang === 'en') ? 1 : -1));
});
