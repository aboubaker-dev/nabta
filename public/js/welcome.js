// The 3 messages of the first visit
translatePage();
listenLangButton();
const welcome = document.getElementById('welcome');
const words = document.getElementById('words').children;
const dots = document.getElementById('dots').children;
const next = document.getElementById('next');
let step = 0;

// the same flower tells the story: it is sick, Nabta looks inside, then it comes back
const story = ['thirsty', 'xray', 'healthy'];
const flower = startFlower(document.getElementById('flower'));
flower.show(story[0], 0);

function show(number) {
  step = Math.max(0, Math.min(number, words.length - 1));
  welcome.dataset.step = step;
  flower.show(story[step], 0);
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
