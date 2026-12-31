// The page for computers: you scroll, the flower lives. Its petals make the QR code, and the visitors plant flowers with their phone.
translatePage();
listenLangButton();

const sections = [...document.querySelectorAll('section')];
const phone = document.getElementById('phone');
const codeBox = document.getElementById('code');
const score = document.getElementById('score');
const side = document.documentElement.dir === 'rtl' ? -1 : 1;

// each word of a title comes alone
document.querySelectorAll('h1, h2').forEach(title => {
  const words = title.textContent.trim().split(' ');
  title.innerHTML = words.map((word, i) => `<span class="word" style="--n:${i}"></span>`).join(' ');
  title.querySelectorAll('.word').forEach((span, i) => { span.textContent = words[i]; });
});

async function findAddress() {
  // the phone cannot open "localhost", it needs the address of this computer
  if (!['localhost', '127.0.0.1'].includes(location.hostname)) return location.origin;
  const res = await fetch('/api/address');
  return (await res.json()).address;
}

const ease = x => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
// the size of the page is measured once, not at each picture: measuring is slow
let end = 0, boxNow = null;
const measure = () => { end = document.body.scrollHeight - innerHeight; boxNow = null; };
addEventListener('resize', measure);
const pageEnd = () => end || (measure(), end);
const whereAreWe = () => Math.min(5, Math.max(0, scrollY / pageEnd() * 5)); // 0 at the top, 5 at the end

// the phone comes from below, stays over the flower, then leaves
function movePhone(p) {
  const here = p > 0.5 && p < 1.62;
  phone.style.visibility = here ? 'visible' : 'hidden';
  if (!here) return null;
  const small = innerWidth < 900, h = innerHeight * (small ? 0.36 : 0.76), w = h * 0.52;
  const come = ease((p - 0.5) / 0.38), leave = ease((p - 1.24) / 0.38);
  const x = innerWidth * (0.5 + (small ? 0 : 0.22 * side)) - w / 2;
  const y = innerHeight * (small ? 0.29 : 0.54) - h / 2 + (1 - come) * innerHeight - leave * innerHeight * 1.1;
  if (phone.style.height !== h + 'px') { phone.style.width = w + 'px'; phone.style.height = h + 'px'; }
  phone.style.transform = `translate(${x}px, ${y}px)`;
  const points = String(Math.round(92 - 44 * ease((p - 0.75) / 0.2)));
  if (score.textContent !== points) score.textContent = points;
  return { x: x + 9, y: y + 9, w: w - 18, h: h - 18 };
}

function findBox() {
  if (boxNow) return boxNow;
  const small = innerWidth < 900, size = Math.min(innerHeight * (small ? 0.36 : 0.58), innerWidth * (small ? 0.7 : 0.36));
  const box = { x: innerWidth * (0.5 + (small ? 0 : 0.21 * side)), y: innerHeight * (small ? 0.72 : 0.48), size };
  Object.assign(codeBox.style, { left: box.x - size / 2 + 'px', top: box.y - size / 2 + 'px', width: size + 'px', height: size + 'px' });
  return boxNow = box;
}

// a soft scroll through the whole story
function goTo(place, seconds) {
  if (calm) return scrollTo(0, place);
  const from = scrollY, start = performance.now();
  let stop = false;
  addEventListener('wheel', () => { stop = true; }, { once: true });
  requestAnimationFrame(function step(now) {
    const t = Math.min(1, Math.max(0, now - start) / (seconds * 1000));
    scrollTo(0, from + (place - from) * (t + ease(t)) / 2);
    if (t < 1 && !stop) requestAnimationFrame(step);
  });
}
document.getElementById('getCode').addEventListener('click', () => goTo(pageEnd() * 0.8, 13 * Math.abs(4 - whereAreWe()) / 4 + 0.5));
document.getElementById('again').addEventListener('click', () => goTo(0, 3));

let shown = '';
function showText(p) {
  const key = [Math.abs(p - Math.round(p)) < (p > 3.5 ? 0.3 : 0.36) ? Math.round(p) : -1, p > 3.6, p > 4.7].join();
  if (key === shown) return; // nothing changed
  shown = key;
  sections.forEach((one, i) => one.classList.toggle('on', Math.abs(p - i) < (i >= 4 ? 0.3 : 0.36)));
  document.getElementById('getCode').classList.toggle('gone', p > 3.6);
  document.getElementById('smallCode').classList.toggle('on', p > 4.7 && codeBox.innerHTML !== '');
}

// ---------- The garden ----------
const names = new Map(); // one label for each flower
function showNames(list) {
  for (const [id, label] of names) if (!list.some(one => one.id === id)) { label.remove(); names.delete(id); }
  for (const one of list) {
    let label = names.get(one.id);
    if (!label) {
      label = document.createElement('span');
      label.textContent = one.name; // only text: a name can never be code
      label.dir = 'auto';
      document.getElementById('names').append(label);
      names.set(one.id, label);
    }
    label.style.opacity = one.show;
    label.style.zIndex = 999 - one.z;
    label.style.transform = `translate(${one.x}px, ${one.y}px) translate(-50%, -100%) scale(${one.size})`;
  }
}

// the page asks the API every 2 seconds: is there a new flower?
async function watchGarden(bloom) {
  let first = true;
  while (true) {
    try {
      const res = await fetch('/api/flowers');
      if (res.ok) {
        const { flowers, total } = await res.json();
        const isNew = bloom.setFlowers(flowers, first);
        first = false;
        if (total) document.getElementById('gardenText').textContent = t(total === 1 ? '1 flower planted. Scan the small code and add yours.' : '{0} flowers planted. Scan the small code and add yours.', total);
        if (isNew && whereAreWe() > 3.4 && whereAreWe() < 4.95) goTo(pageEnd(), 3); // go and see it
      }
    } catch (error) { /* the server is off for a moment, we ask again */ }
    await new Promise(resolve => setTimeout(resolve, 2000));
  }
}

async function start() {
  const home = await findAddress().catch(() => null);
  const address = home; // the big code opens the app
  let code = null;
  if (address) {
    code = qrcode(0, 'M');
    code.addData(address);
    code.make();
    codeBox.innerHTML = code.createSvgTag({ scalable: true, margin: 0 });
    // the small code of the garden opens the page where you plant a flower
    const garden = qrcode(0, 'M');
    garden.addData(home + '/garden.html');
    garden.make();
    document.getElementById('smallCode').innerHTML = garden.createSvgTag({ scalable: true, margin: 0 });
    codeBox.querySelector('rect')?.remove(); // no white square, the petals are under it
    document.getElementById('address').textContent = address;
    document.getElementById('wifi').hidden = address.startsWith('https:');
  } else {
    document.getElementById('help').textContent = t('Connect this computer to the Wi-Fi, then reload the page.');
  }

  const bloom = startBloom(document.getElementById('bloom'), code);
  if (!bloom) { // very old computer: only the text and the code
    document.documentElement.style.background = '#fff3e6';
    document.body.style.height = 'auto';
    document.body.classList.add('light');
    codeBox.style.opacity = 1;
    findBox();
    return showText(4);
  }

  watchGarden(bloom);
  let now = whereAreWe(), last = performance.now();
  requestAnimationFrame(function frame(time) {
    const pause = Math.min(0.1, (time - last) / 1000);
    last = time;
    now += (whereAreWe() - now) * (calm ? 1 : 1 - Math.exp(-pause * 6)); // soft, even with a mouse wheel
    showText(now);
    const look = bloom.draw(now, time / 1000, movePhone(now), findBox());
    playSound(now, time / 1000);
    showNames(look.names);
    document.body.classList.toggle('light', look.light > 0.5);
    const seen = String(ease((look.code - 0.97) / 0.03));
    if (codeBox.style.opacity !== seen) codeBox.style.opacity = seen;
    requestAnimationFrame(frame);
  });
}
start();
