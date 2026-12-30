const scanner = document.getElementById('scanner');
const video = document.getElementById('video');
const preview = document.getElementById('preview');
const message = document.getElementById('message');
<<<<<<< HEAD
=======
const cameraHelp = document.getElementById('cameraHelp');
>>>>>>> 8e10619ceaf24525ee2e237fcb6fdae2360289d7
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
<<<<<<< HEAD
async function startCamera() {
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    video.srcObject = stream;
  } catch (error) {
    // The live camera needs https (or localhost) and the permission of the user.
    // Without it, the green button opens the camera of the phone.
    message.textContent = 'Press the green button to take a photo.';
  }
}

=======
const wait = time => new Promise(resolve => setTimeout(resolve, time));

function openCamera() {
  return navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
}

async function startCamera() {
  cameraHelp.hidden = true;
  message.textContent = '';

  // phones give the live camera only to https pages
  if (!navigator.mediaDevices) {
    showCameraHelp('The live camera needs the https link',
      'This page was opened with http. Open the https link of the app, or take a photo here.', 'Take a photo');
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

function showCameraHelp(title, text, button) {
  cameraHelp.querySelector('h2').textContent = title;
  cameraHelp.querySelector('p').textContent = text;
  cameraHelp.querySelector('button').textContent = button;
  cameraHelp.hidden = false;
}

cameraHelp.querySelector('button').addEventListener('click', () =>
  navigator.mediaDevices ? startCamera() : phoneCamera.click());

>>>>>>> 8e10619ceaf24525ee2e237fcb6fdae2360289d7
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
    message.textContent = 'This photo cannot be read. Try a JPG or a PNG.';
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
<<<<<<< HEAD
=======
  cameraHelp.hidden = true;
>>>>>>> 8e10619ceaf24525ee2e237fcb6fdae2360289d7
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
    if (error.status === 422) message.textContent = 'No plant found in this photo. Move closer and try again.';
    else if (error.status === 429) message.textContent = 'Too many scans. Wait a minute and try again.';
    else if (error.status === 503) message.textContent = 'The AI key is missing or wrong.';
    else if (error.status === 502) message.textContent = 'The AI is busy right now. Try again in a minute.';
    else message.textContent = 'The scan failed. Try again.';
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

startCamera();
