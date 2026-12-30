// Used by all the pages

const token = localStorage.getItem('token');

// ---------- API ----------
async function api(url, options = {}) {
  options.headers = { ...options.headers, Authorization: 'Bearer ' + token };
  const res = await fetch('/api' + url, options);

  // the session is finished
  if (res.status === 401 && !['/auth/login', '/auth/register'].includes(url)) logout();

  const data = await res.json();
  if (!res.ok) {
    const error = new Error(data.error);
    error.status = res.status;
    throw error;
  }
  return data;
}

function logout() {
  localStorage.removeItem('token');
  location.href = 'login.html';
}

// ---------- Bottom buttons ----------
function tab(page, name, picture) {
  return `<a class="tab ${page === thisPage ? 'active' : ''}" href="${page}">${icon(picture)}${name}</a>`;
}

function showMenu() {
  if (!token) return;
  document.getElementById('tabs').innerHTML = `
    ${tab('index.html', 'Home', 'home')}
    ${tab('plants.html', 'Plants', 'plants')}
    <a class="scan-tab" href="scan.html" aria-label="Scan a plant">${icon('scan')}</a>
    ${tab('tasks.html', 'Tasks', 'tasks')}
    ${tab('profile.html', 'Profile', 'user')}`;
}

// ---------- The green button opens the camera ----------
// Draws the photo smaller, so it is quick to send
function resize(source, width, height, max) {
  const scale = Math.min(1, max / Math.max(width, height));
  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  canvas.getContext('2d').drawImage(source, 0, 0, canvas.width, canvas.height);
  return canvas;
}

// With https, the scan page shows the live camera.
// Without it, the camera of the phone opens at once, and the scan page receives the photo.
function openPhoneCamera(page) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = 'image/*';
  input.setAttribute('capture', 'environment');
  input.hidden = true;
  document.body.append(input);

  input.addEventListener('change', async function () {
    try {
      const image = await createImageBitmap(input.files[0]);
      sessionStorage.setItem('taken', resize(image, image.width, image.height, 800).toDataURL('image/jpeg', 0.85));
    } catch (error) {
      console.error(error); // the scan page then shows its two buttons
    }
    location.href = page;
  });
  // the camera was closed without a photo: the scan page also has "Upload a photo"
  input.addEventListener('cancel', () => { location.href = page; });
  input.click();
}

document.addEventListener('click', function (event) {
  const link = event.target.closest('a[href^="scan.html"]');
  if (!link || navigator.mediaDevices) return;
  event.preventDefault();
  openPhoneCamera(link.href);
});

// ---------- Window from the bottom ----------
function openSheet(html) {
  const sheet = document.createElement('dialog');
  sheet.className = 'bottom-sheet';
  sheet.innerHTML = html;
  document.body.append(sheet);
  sheet.showModal();
  sheet.addEventListener('close', () => sheet.remove());
  sheet.addEventListener('click', event => {
    if (event.target === sheet || event.target.closest('.close')) sheet.close();
  });
  return sheet;
}

// onDone runs when the server has deleted the plant
function askDelete(plantId, name, onDone) {
  const sheet = openSheet(`
    <h2>Delete ${clean(name)}?</h2>
    <p>Its tasks and its history are deleted too. You cannot get them back.</p>
    <p class="error" role="alert"></p>
    <button class="button danger" id="delete">${icon('trash')}Delete</button>
    <button class="button soft close">Keep it</button>`);

  sheet.querySelector('#delete').addEventListener('click', async function () {
    this.disabled = true;
    try {
      await api('/plants/' + plantId, { method: 'DELETE' });
      localStorage.removeItem('photo-' + plantId);
      sheet.close();
      onDone();
    } catch (error) {
      this.disabled = false;
      sheet.querySelector('.error').textContent = 'The plant was not deleted. Try again.';
    }
  });
}

// ---------- Small helpers ----------
function icon(name) {
  return `<i class="icon ${name}"></i>`;
}

// text from the server can contain < or >
function clean(text) {
  const div = document.createElement('div');
  div.textContent = text ?? '';
  return div.innerHTML.replace(/"/g, '&quot;');
}

// The photos come from the backend with the plants
const photos = {};

async function getPlants() {
  const { plants } = await api('/plants');
  for (const plant of plants) {
    photos[plant.id] = plant.photo;
    if (!plant.photo) sendOldPhoto(plant.id);
  }
  return plants;
}

// Before, the photos were saved only in this browser.
// We send them to the backend, so they appear on the other devices.
async function sendOldPhoto(plantId) {
  const old = localStorage.getItem('photo-' + plantId);
  if (!old) return;
  try {
    const bytes = Uint8Array.from(atob(old.split(',')[1]), letter => letter.charCodeAt(0));
    const data = new FormData();
    data.append('image', new Blob([bytes], { type: 'image/jpeg' }), 'plant.jpg');
    await api(`/plants/${plantId}/photo`, { method: 'PATCH', body: data });
  } catch (error) {
    console.error(error);
  }
}

function plantPhoto(plantId) {
  // old scans have their photo only in this browser
  return photos[plantId] || localStorage.getItem('photo-' + plantId) || 'img/leaf.svg';
}

const statusTitles = { healthy: "It's healthy", thirsty: "It's thirsty", pest: 'It has insects', soil_issue: 'The soil is bad' };

function healthRing(score) {
  return `
    <svg class="ring ${score < 70 ? 'care' : ''}" viewBox="0 0 100 100" role="img" aria-label="Health ${score} out of 100">
      <circle cx="50" cy="50" r="42"/>
      <circle class="value" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${score} 100"/>
      <text x="50" y="60">${score}</text>
    </svg>`;
}

// Water, soil, insects, light
function checkList(plant, checks) {
  const list = [
    { icon: 'water', name: 'Water', value: plant.waterNeeds, bad: plant.status === 'thirsty' },
    { icon: 'soil', name: 'Soil', value: checks.soilCondition, bad: plant.status === 'soil_issue' },
    { icon: 'insects', name: 'Insects', value: checks.insects, bad: plant.status === 'pest' },
    { icon: 'light', name: 'Light', value: plant.lightNeeds, bad: false }
  ];
  return `<ul class="checks">${list.map(one => `
    <li class="${one.bad ? 'bad' : ''}">${icon(one.icon)}<span>${one.name}</span><b>${clean(one.value || '-')}</b></li>`).join('')}</ul>`;
}

function plantCard(plant) {
  return `
    <div class="plant">
      <a href="plant.html?id=${plant.id}">
        <img src="${plantPhoto(plant.id)}" alt="">
        <span><h3>${clean(plant.name)}</h3>
        <small class="${plant.status === 'healthy' ? 'good' : ''}">${statusTitles[plant.status] || clean(plant.status)}</small></span>
      </a>
      <button class="remove" data-id="${plant.id}" data-name="${clean(plant.name)}" aria-label="Delete ${clean(plant.name)}">${icon('trash')}</button>
    </div>`;
}

const taskIcons = { water: 'water', rotate: 'light', pest_control: 'insects', soil: 'soil' };

// what to do, then a button "Done"
function taskRow(task, text) {
  const late = !task.isCompleted && isBeforeToday(task.dueDate);
  return `
    <li class="task ${task.category} ${task.isCompleted ? 'done' : ''}">
      <span class="what">${icon(taskIcons[task.category] || 'plants')}</span>
      <div><b>${clean(task.title)}</b>${late ? '<small class="late">Late, do it today</small>' : text ? `<small>${text}</small>` : ''}</div>
      <button class="tick" data-id="${task.id}" ${task.isCompleted ? 'disabled' : ''} aria-label="Done: ${clean(task.title)}">${icon('check')}<span>Done</span></button>
    </li>`;
}

// Click on "Done": the task fills with water, then onDone runs
function listenTasks(box, onDone) {
  box.addEventListener('click', async function (event) {
    const button = event.target.closest('.tick');
    if (!button) return;
    const row = button.closest('.task');
    button.disabled = true;
    row.classList.add('done', 'filling');
    try {
      await api(`/tasks/${button.dataset.id}/complete`, { method: 'PATCH' });
      if (onDone) onDone(button.dataset.id);
    } catch (error) {
      row.classList.remove('done', 'filling');
      button.disabled = false;
      alert('The task was not saved. Try again.');
    }
  });
}

// ---------- Dates ----------
function addDays(number) {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + number);
  return date;
}

function sameDay(a, b) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

function dayName(date) {
  if (sameDay(date, addDays(0))) return 'Today';
  if (sameDay(date, addDays(1))) return 'Tomorrow';
  return new Date(date).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric' });
}

function isBeforeToday(date) {
  return new Date(date) < addDays(0);
}

// tasks of today + the late ones
function todayTasks(tasks) {
  return tasks.filter(task => sameDay(task.dueDate, new Date()) || (isBeforeToday(task.dueDate) && !task.isCompleted));
}

showMenu();
