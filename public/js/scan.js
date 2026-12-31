const scanner = document.getElementById('scanner');
const video = document.getElementById('video');
const preview = document.getElementById('preview');
const message = document.getElementById('message');
const help = document.getElementById('help');
const file = document.getElementById('file');
const phoneCamera = document.getElementById('phoneCamera');
const result = document.getElementById('result');
const steps = [...document.getElementById('steps').children];

// scan.html?plant=ID scans the same plant again
const plantId = new URLSearchParams(location.search).get('plant');
let stream = null;

// behind the two buttons: a flower seen with x-rays
startFlower(document.getElementById('flower'), { mood: 'xray', xray: 1, life: 0.6, size: 1.05, y: -0.14, turnX: 0.5, turnY: -0.5 });

// ---------- Camera ----------
const wait = time => new Promise(resolve => setTimeout(resolve, time));

function openCamera() {
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
}

// The live camera works only on an https address.
// On the others, the button opens the camera of the phone.
async function startCamera() {
  if (!navigator.mediaDevices) return phoneCamera.click();

  try {
    // sometimes the camera is still busy: we wait a little and try once more
    stream = await openCamera().catch(async error => {
      if (error.name === 'NotAllowedError') throw error;
      await wait(700);
      return openCamera();
    });
    video.srcObject = stream;
    scanner.classList.remove('choosing');
    await video.play().catch(() => {});
  } catch (error) {
    console.error(error);
    say(error.name === 'NotAllowedError'
      ? 'The camera is blocked. Press Open the camera, then Allow.'
      : 'The camera did not open. Close the other apps that use it and try again.');
  }
}

function stopCamera() {
  if (stream) stream.getTracks().forEach(track => track.stop());
}

// in the middle of the live camera, or above the two buttons
function say(text) {
  const place = scanner.classList.contains('choosing') ? help : message;
  place.textContent = t(text);
}

// ---------- Buttons ----------
document.getElementById('open').addEventListener('click', startCamera);
document.getElementById('choosePhoto').addEventListener('click', () => file.click());
document.getElementById('upload').addEventListener('click', () => file.click());
document.getElementById('shutter').addEventListener('click', function () {
  if (video.videoWidth) scan(video, video.videoWidth, video.videoHeight);
});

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
// Draws the photo smaller, so it is quick to send
function resize(source, width, height, max) {
  const scale = Math.min(1, max / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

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
  scanner.classList.add('busy');
  const timer = showSteps();

  const data = new FormData();
  data.append('image', blob, 'plant.jpg');
  data.append('lang', lang);
  if (plantId) data.append('plantId', plantId);

  try {
    const answer = await api('/scans', { method: 'POST', body: data });
    clearInterval(timer);
    showResult(answer, photo);
  } catch (error) {
    clearInterval(timer);
    scanner.classList.remove('busy');
    preview.hidden = true;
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
      <h2>${t('Your new tasks')}</h2>
      <ul class="plan">${aiDetails.suggestedTasks.map(task => `
        <li><b>${clean(task.title)}</b><small>${dayName(addDays(task.daysFromNow || 0))}</small></li>`).join('')}
      </ul>
      <a class="button" href="tasks.html">${t('See my week')}</a>
    </div>`;
  result.hidden = false;
  document.querySelector('main').scrollTo(0, 0);
}
