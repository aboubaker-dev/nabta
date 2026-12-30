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

function needLogin() {
  if (!token) location.href = 'login.html';
}

// ---------- Menu ----------
const links = [
  { page: 'index.html', name: 'Home', icon: 'home' },
  { page: 'plants.html', name: 'My plants', icon: 'plants' },
  { page: 'tasks.html', name: 'Tasks', icon: 'tasks' }
];

function showMenu() {
  const page = location.pathname.split('/').pop() || 'index.html';
  const [home, plants, tasks] = links.map(link => `
    <a href="${link.page}" class="${link.page === page ? 'active' : ''}">${icon(link.icon)}<span>${link.name}</span></a>`);
  const account = token
    ? `<button class="logout">${icon('logout')}<span>Logout</span></button>`
    : `<a href="login.html">${icon('logout')}<span>Login</span></a>`;

  // computer
  document.getElementById('top').innerHTML = `
    <a class="logo" href="index.html"><img src="img/logo.svg" alt="">nabta</a>
    <div class="links">${home}${plants}${tasks}</div>
    <div class="account">${account}</div>
    <button class="theme" aria-label="Dark mode">${icon('moon')}${icon('sun')}</button>
    <a class="button" href="scan.html">${icon('scan')}Scan a plant</a>`;

  // phone
  document.getElementById('tabs').innerHTML = `
    ${home}${plants}
    <a class="scan-tab" href="scan.html" aria-label="Scan a plant">${icon('scan')}</a>
    ${tasks}${account}`;

  document.querySelector('.theme').addEventListener('click', changeTheme);
  document.querySelectorAll('.logout').forEach(b => b.addEventListener('click', logout));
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

const statusNames = { healthy: 'Healthy', thirsty: 'Needs water', pest: 'Insects', soil_issue: 'Soil problem' };
const statusTitles = { healthy: "It's healthy", thirsty: "It's thirsty", pest: 'It has insects', soil_issue: 'The soil is bad' };

function statusBadge(status) {
  return `<span class="status ${status === 'healthy' ? '' : 'care'}">${statusNames[status] || clean(status)}</span>`;
}

function healthRing(score) {
  return `
    <svg class="ring ${score < 70 ? 'care' : ''}" viewBox="0 0 100 100" role="img" aria-label="Health ${score} out of 100">
      <circle cx="50" cy="50" r="42"/>
      <circle class="value" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${score} 100"/>
      <text x="50" y="60">${score}</text>
    </svg>`;
}

// The 4 squares: water, soil, insects, light
function checkTiles(plant, checks) {
  const tiles = [
    { icon: 'water', name: 'Water', value: plant.waterNeeds, bad: plant.status === 'thirsty' },
    { icon: 'soil', name: 'Soil', value: checks.soilCondition, bad: plant.status === 'soil_issue' },
    { icon: 'insects', name: 'Insects', value: checks.insects, bad: plant.status === 'pest' },
    { icon: 'light', name: 'Light', value: plant.lightNeeds, bad: false }
  ];
  return `<ul class="checks">${tiles.map(tile => `
    <li class="${tile.bad ? 'problem' : ''}">
      <span>${icon(tile.icon)}</span>
      <div><small>${tile.name}</small><b>${clean(tile.value || '-')}</b></div>
    </li>`).join('')}</ul>`;
}

function plantCard(plant) {
  return `
    <a class="plant card" href="plant.html?id=${plant.id}">
      <img src="${plantPhoto(plant.id)}" alt="">
      <h3>${clean(plant.name)}</h3>
      ${statusBadge(plant.status)}
      <div class="bar ${plant.healthScore < 70 ? 'care' : ''}"><i style="width: ${plant.healthScore}%"></i></div>
      <small>Health ${plant.healthScore}</small>
    </a>`;
}

function taskRow(task) {
  const late = !task.isCompleted && isBeforeToday(task.dueDate);
  return `
    <li class="task card ${task.isCompleted ? 'done' : ''}">
      <button class="tick" data-id="${task.id}" ${task.isCompleted ? 'disabled' : ''} aria-label="Done: ${clean(task.title)}">${icon('check')}</button>
      <a href="plant.html?id=${task.plantId}">
        <img src="${plantPhoto(task.plantId)}" alt="">
        <span><b>${clean(task.title)}</b><small>${clean(task.plant?.name)} ${late ? '<em>Late</em>' : ''}</small></span>
      </a>
    </li>`;
}

// Click on the circle of a task, then reload the list
function listenTasks(box, reload) {
  box.addEventListener('click', async function (event) {
    const button = event.target.closest('.tick');
    if (!button) return;
    button.disabled = true;
    try {
      await api(`/tasks/${button.dataset.id}/complete`, { method: 'PATCH' });
      reload();
    } catch (error) {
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

function isBeforeToday(date) {
  return new Date(date) < addDays(0);
}

// tasks of today + the late ones
function todayTasks(tasks) {
  return tasks.filter(task => sameDay(task.dueDate, new Date()) || (isBeforeToday(task.dueDate) && !task.isCompleted));
}

showMenu();
