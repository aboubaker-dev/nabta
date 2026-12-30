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

// ---------- Bottom buttons ----------
function tab(page, name, picture) {
  const current = location.pathname.split('/').pop() || 'index.html';
  return `<a class="tab ${page === current ? 'active' : ''}" href="${page}">${icon(picture)}${name}</a>`;
}

function showMenu() {
  if (!token) return;
  document.getElementById('tabs').innerHTML = `
    ${tab('index.html', 'Home', 'home')}
    ${tab('plants.html', 'Plants', 'plants')}
    <a class="scan-tab" href="scan.html" aria-label="Scan a plant">${icon('scan')}</a>
    ${tab('tasks.html', 'Tasks', 'tasks')}
    <button class="tab" id="me">${icon('user')}Me</button>`;
  document.getElementById('me').addEventListener('click', showMe);
}

// "Me" opens from the bottom: account, dark mode, logout
async function showMe() {
  const box = document.createElement('dialog');
  box.className = 'me';
  box.innerHTML = `
    <h2>My account</h2>
    <p>...</p>
    <button data-do="theme">${icon('moon')}Light or dark</button>
    <button data-do="welcome">${icon('info')}What is Nabta?</button>
    <button data-do="logout">${icon('logout')}Logout</button>
    <button data-do="close">${icon('back')}Close</button>
    <small>Dahlia photo: vultilion, Flickr, <a href="https://creativecommons.org/licenses/by/2.0/">CC BY 2.0</a>, colors changed</small>`;
  document.body.append(box);
  box.showModal();

  box.addEventListener('close', () => box.remove());
  box.addEventListener('click', function (event) {
    const action = event.target.closest('button')?.dataset.do;
    if (action === 'theme') changeTheme();
    if (action === 'welcome') location.href = 'welcome.html';
    if (action === 'logout') logout();
    if (action === 'close' || event.target === box) box.close();
  });

  try {
    const { user } = await api('/auth/me');
    box.querySelector('h2').textContent = user.name;
    box.querySelector('p').textContent = user.email;
  } catch (error) {
    box.querySelector('p').textContent = 'No connection';
  }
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
    <a class="plant" href="plant.html?id=${plant.id}">
      <img src="${plantPhoto(plant.id)}" alt="">
      <div><h3>${clean(plant.name)}</h3>
      <small class="${plant.status === 'healthy' ? 'good' : ''}">${statusTitles[plant.status] || clean(plant.status)}</small></div>
    </a>`;
}

// text: the small line under the task. Without it we show the name and the photo of the plant
function taskRow(task, text) {
  const late = !task.isCompleted && isBeforeToday(task.dueDate);
  return `
    <li class="task ${task.isCompleted ? 'done' : ''}">
      <button class="tick" data-id="${task.id}" ${task.isCompleted ? 'disabled' : ''} aria-label="Done: ${clean(task.title)}"><span>${icon('check')}</span></button>
      <a href="plant.html?id=${task.plantId}"><b>${clean(task.title)}</b><small>${late ? '<em>Late</em>' : ''} ${text && late ? '' : clean(text || task.plant?.name)}</small></a>
      ${text ? '' : `<img src="${plantPhoto(task.plantId)}" alt="">`}
    </li>`;
}

// Click on the circle of a task: it fills with water
function listenTasks(box) {
  box.addEventListener('click', async function (event) {
    const button = event.target.closest('.tick');
    if (!button) return;
    const row = button.closest('.task');
    button.disabled = true;
    row.classList.add('done', 'filling');
    try {
      await api(`/tasks/${button.dataset.id}/complete`, { method: 'PATCH' });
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
