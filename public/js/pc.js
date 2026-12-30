// The page for computers: a QR code that opens the app on the phone
async function showCode() {
  let address = location.origin;
  const help = document.getElementById('help');

  if (['localhost', '127.0.0.1'].includes(location.hostname)) {
    // the phone cannot open "localhost", it needs the Wi-Fi address of this computer
    const res = await fetch('/api/address');
    address = (await res.json()).address;
<<<<<<< HEAD
=======
    if (address?.startsWith('https:')) help.textContent = "Scan this code with your phone's camera.";
>>>>>>> 8e10619ceaf24525ee2e237fcb6fdae2360289d7
  } else if (location.protocol === 'https:') {
    help.textContent = "Scan this code with your phone's camera.";
  }

  if (!address) {
    help.textContent = 'Connect this computer to the Wi-Fi, then reload the page.';
    return;
  }

  const code = qrcode(0, 'M');
  code.addData(address);
  code.make();
  document.getElementById('qr').innerHTML = code.createSvgTag({ scalable: true, margin: 0 });
  document.getElementById('qr').hidden = false;
  document.getElementById('address').textContent = address;
}

showCode();
