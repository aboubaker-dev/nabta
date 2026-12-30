// The page for computers: the flower, then the QR code that opens the app on the phone
translatePage();
listenLangButton();

const main = document.getElementById('main');
const qr = document.getElementById('qr');
const help = document.getElementById('help');
let flower = null;

async function findAddress() {
  // the phone cannot open "localhost", it needs the address of this computer
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return location.origin;
  const res = await fetch('/api/address');
  return (await res.json()).address;
}

async function start() {
  const address = await findAddress().catch(() => null);
  let code = null;

  if (address) {
    code = qrcode(0, 'M');
    code.addData(address);
    code.make();
    qr.innerHTML = code.createSvgTag({ scalable: true, margin: 0 });
    document.getElementById('address').textContent = address;
    document.getElementById('wifi').hidden = address.startsWith('https:');
  } else {
    help.textContent = t('Connect this computer to the Wi-Fi, then reload the page.');
  }

  flower = startFlower(code, document.querySelectorAll('.found'));
  if (!flower) showCode(true); // very old computer: only the code
}

// true: the flower becomes the code. false: the code becomes the flower
async function showCode(show) {
  document.getElementById('first').classList.toggle('off', show);
  document.getElementById('second').classList.toggle('off', !show);
  main.classList.toggle('ready', show);
  if (!show) qr.classList.remove('on');
  if (flower) await flower.change(show);
  if (show && main.classList.contains('ready') && qr.innerHTML) qr.classList.add('on');
}

document.getElementById('getCode').addEventListener('click', () => showCode(true));
document.getElementById('back').addEventListener('click', () => showCode(false));

// ---------- How it works ----------
const phone = document.getElementById('phone');
const steps = [...document.getElementById('steps').children];
const pictures = ['photo', 'result', 'tasks', 'healed'];
phone.innerHTML = pictures.map(name => `<img src="img/pc/${name}-${lang}.jpg" alt="">`).join('');

// the step in the middle of the window gives its picture to the phone
const watcher = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  const number = steps.indexOf(entry.target);
  steps.forEach((step, i) => step.classList.toggle('on', i === number));
  [...phone.children].forEach((picture, i) => picture.classList.toggle('on', i === number));
  phone.dataset.step = number;
}), { rootMargin: '-50% 0px -50% 0px' });
steps.forEach(step => watcher.observe(step));
steps[0].classList.add('on');
phone.children[0].classList.add('on');

document.getElementById('tryIt').addEventListener('click', () => {
  scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  setTimeout(() => showCode(true), calm ? 0 : 900);
});

start();
