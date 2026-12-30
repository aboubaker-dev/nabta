const scanner = document.getElementById('scanner');
const video = document.getElementById('video');
const preview = document.getElementById('preview');
const message = document.getElementById('message');
const cameraHelp = document.getElementById('cameraHelp');
const file = document.getElementById('file');
const phoneCamera = document.getElementById('phoneCamera');
const parts = document.getElementById('parts');
const result = document.getElementById('result');
const steps = [...document.getElementById('steps').children];

// scan.html?plant=ID scans the same plant again
const plantId = new URLSearchParams(location.search).get('plant');
let part = 'flower';
let stream = null;

// ---------- Camera ----------
const wait = time => new Promise(resolve => setTimeout(resolve, time));

function openCamera() {
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
}

async function startCamera() {
  cameraHelp.hidden = true;
  message.textContent = '';

  // no live camera on this address: the button opens the camera of the phone
  if (!navigator.mediaDevices) {
    showCameraHelp('', 'Take a photo, or choose one that you already have.', 'Open the camera');
    return;
  }

  try {
    // sometimes the camera is still busy: we wait a little and try once more
    stream = await openCamera().catch(async error => {
      if (error.name === 'NotAllowedError') throw error;
      await wait(700);
      return openCamera();
    });
    video.srcObject = stream;
    await video.play().catch(() => {});
  } catch (error) {
    console.error(error);
    if (error.name === 'NotAllowedError') {
      showCameraHelp('The camera is blocked',
        'Press Try again, then Allow. On iPhone you can also open the page menu next to the address, then Website Settings, Camera, Allow.', 'Try again');
    } else {
      showCameraHelp('The camera did not open', `Close the other apps that use it, then try again. (${error.name})`, 'Try again');
    }
  }
}

// one place for the text: in the middle, above the buttons if they are open
function say(text) {
  if (cameraHelp.hidden) message.textContent = text;
  else cameraHelp.querySelector('p').textContent = text;
}

function showCameraHelp(title, text, button) {
  cameraHelp.querySelector('h2').textContent = title;
  cameraHelp.querySelector('p').textContent = text;
  cameraHelp.querySelector('.white').textContent = button;
  cameraHelp.hidden = false;
}

cameraHelp.querySelector('.white').addEventListener('click', () =>
  navigator.mediaDevices ? startCamera() : phoneCamera.click());
cameraHelp.querySelector('.upload').addEventListener('click', () => file.click());

function stopCamera() {
  if (stream) stream.getTracks().forEach(track => track.stop());
}

// ---------- Buttons ----------
parts.addEventListener('click', function (event) {
  if (!event.target.dataset.part) return;
  parts.querySelector('.selected').classList.remove('selected');
  event.target.classList.add('selected');
  part = event.target.dataset.part;
});

document.getElementById('shutter').addEventListener('click', function () {
  if (video.videoWidth) {
    scan(video, video.videoWidth, video.videoHeight);
  } else {
    phoneCamera.click();
  }
});

document.getElementById('upload').addEventListener('click', () => file.click());

async function readPhoto(event) {
  const photo = event.target.files[0];
  if (!photo) return;
  try {
    const image = await createImageBitmap(photo);
    scan(image, image.width, image.height);
  } catch (error) {
    say('This photo cannot be read. Try a JPG or a PNG.');
  }
  event.target.value = '';
}

file.addEventListener('change', readPhoto);
phoneCamera.addEventListener('change', readPhoto);

// ---------- Scan ----------
// Water, soil, insects, light: one after the other while the AI works
function showSteps() {
  let number = 0;
  const light = () => steps.forEach((step, i) => step.classList.toggle('on', i === number % steps.length));
  light();
  return setInterval(() => { number++; light(); }, 900);
}

async function scan(source, width, height) {
  const big = resize(source, width, height, 800);
  const photo = resize(source, width, height, 600).toDataURL('image/jpeg', 0.8);
  const blob = await new Promise(resolve => big.toBlob(resolve, 'image/jpeg', 0.85));

  preview.src = photo;
  preview.hidden = false;
  message.textContent = '';
  cameraHelp.hidden = true;
  scanner.classList.add('busy');
  const timer = showSteps();

  const data = new FormData();
  data.append('image', blob, 'plant.jpg');
  data.append('scanTarget', part);
  data.append('lang', 'en');
  if (plantId) data.append('plantId', plantId);

  try {
    const answer = await api('/scans', { method: 'POST', body: data });
    clearInterval(timer);
    showResult(answer, photo);
  } catch (error) {
    clearInterval(timer);
    scanner.classList.remove('busy');
    preview.hidden = true;
    if (!stream) startCamera(); // shows the two buttons again
    if (error.status === 422) say('No plant found in this photo. Move closer and try again.');
    else if (error.status === 429) say('Too many scans. Wait a minute and try again.');
    else if (error.status === 503) say('The AI key is missing or wrong.');
    else if (error.status === 502) say('The AI is busy right now. Try again in a minute.');
    else say('The scan failed. Try again.');
  }
}

function showResult({ plant, aiDetails }, photo) {
  stopCamera();
  scanner.hidden = true;
  document.body.classList.remove('scan-page');

  result.innerHTML = `
    <div class="cover"><img src="${photo}" alt=""></div>
    <div class="details">
      <div class="title">
        <div><h1>${statusTitles[plant.status] || clean(plant.status)}</h1><p>${clean(plant.name)}</p></div>
        ${healthRing(plant.healthScore)}
      </div>
      <p class="diagnosis">${clean(aiDetails.diagnosis)}</p>
      ${checkList(plant, aiDetails.checks)}
      <h2>Your new tasks</h2>
      <ul class="plan">${aiDetails.suggestedTasks.map(task => `
        <li><b>${clean(task.title)}</b><small>${dayName(addDays(task.daysFromNow || 0))}</small></li>`).join('')}
      </ul>
      <a class="button" href="tasks.html">See my week</a>
    </div>`;
  result.hidden = false;
  document.querySelector('main').scrollTo(0, 0);
}

// the photo was already taken with the green button of another page
async function start() {
  const taken = sessionStorage.getItem('taken');
  sessionStorage.removeItem('taken');
  if (!taken) return startCamera();
  const image = new Image();
  image.src = taken;
  await image.decode();
  scan(image, image.naturalWidth, image.naturalHeight);
}

start();
