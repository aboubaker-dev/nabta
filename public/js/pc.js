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

start();
