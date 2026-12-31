// Used by all the pages
translatePage();
listenLangButton();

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
  return `<a class="tab ${page === thisPage ? 'active' : ''}" href="${page}">${icon(picture)}${t(name)}</a>`;
}

function showMenu() {
  if (!token) return;
  document.getElementById('tabs').innerHTML = `
    ${tab('index.html', 'Home', 'home')}
    ${tab('plants.html', 'Plants', 'plants')}
    <a class="scan-tab" href="scan.html" aria-label="${t('Scan a plant')}">${icon('scan')}</a>
    ${tab('tasks.html', 'Tasks', 'tasks')}
    ${tab('profile.html', 'Profile', 'user')}`;
}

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
    <h2>${clean(t('Delete {0}?', name))}</h2>
    <p>${t('Its tasks and its history are deleted too. You cannot get them back.')}</p>
    <p class="error" role="alert"></p>
    <button class="button danger" id="delete">${icon('trash')}${t('Delete')}</button>
    <button class="button soft close">${t('Keep it')}</button>`);

  sheet.querySelector('#delete').addEventListener('click', async function () {
    this.disabled = true;
    try {
      await api('/plants/' + plantId, { method: 'DELETE' });
      localStorage.removeItem('photo-' + plantId);
      sheet.close();
      onDone();
    } catch (error) {
      this.disabled = false;
      sheet.querySelector('.error').textContent = t('The plant was not deleted. Try again.');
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

const statusTitles = { healthy: t("It's healthy"), thirsty: t("It's thirsty"), pest: t('It has insects'), soil_issue: t('The soil is bad') };

// the color of the card (style.css)
function mood(plant) {
  return statusTitles[plant.status] ? plant.status : 'healthy';
}

function healthRing(score) {
  return `
    <svg class="ring ${score < 70 ? 'care' : ''}" viewBox="0 0 100 100" role="img" aria-label="${t('Health {0} out of 100', score)}">
      <circle cx="50" cy="50" r="42"/>
      <circle class="value" cx="50" cy="50" r="42" pathLength="100" stroke-dasharray="${score} 100"/>
      <text x="50" y="60">${score}</text>
    </svg>`;
}

// Water, soil, insects, light
function checkList(plant, checks) {
  const list = [
    { icon: 'water', name: t('Water'), value: plant.waterNeeds, bad: plant.status === 'thirsty' },
    { icon: 'soil', name: t('Soil'), value: checks.soilCondition, bad: plant.status === 'soil_issue' },
    { icon: 'insects', name: t('Insects'), value: checks.insects, bad: plant.status === 'pest' },
    { icon: 'light', name: t('Light'), value: plant.lightNeeds, bad: false }
  ];
  return `<ul class="checks">${list.map(one => `
    <li class="${one.bad ? 'bad' : ''}">${icon(one.icon)}<span>${one.name}</span><b>${clean(one.value || '-')}</b></li>`).join('')}</ul>`;
}

function plantCard(plant) {
  return `
    <div class="plant ${mood(plant)}">
      <a href="plant.html?id=${plant.id}">
        <img src="${plantPhoto(plant.id)}" alt="">
        <span><h3>${clean(plant.name)}</h3>
        <small>${statusTitles[plant.status] || clean(plant.status)}</small></span>
        <b class="score">${plant.healthScore}</b>
      </a>
      <button class="remove" data-id="${plant.id}" data-name="${clean(plant.name)}" aria-label="${clean(t('Delete {0}', plant.name))}">${icon('trash')}</button>
    </div>`;
}

const taskIcons = { water: 'water', rotate: 'light', pest_control: 'insects', soil: 'soil' };

// what to do, then a button "Done"
function taskRow(task, text) {
  const late = !task.isCompleted && isBeforeToday(task.dueDate);
  return `
    <li class="task ${task.category} ${task.isCompleted ? 'done' : ''}">
      <span class="what">${icon(taskIcons[task.category] || 'plants')}</span>
      <div><b>${clean(task.title)}</b>${late ? '<small class="late">' + t('Late, do it today') + '</small>' : text ? `<small>${text}</small>` : ''}</div>
      <button class="tick" data-id="${task.id}" ${task.isCompleted ? 'disabled' : ''} aria-label="${clean(t('Done: {0}', task.title))}">${icon('check')}<span>${t('Done')}</span></button>
    </li>`;
}

// Click on "Done": the server saves it, then onDone runs
function listenTasks(box, onDone) {
  box.addEventListener('click', async function (event) {
    const button = event.target.closest('.tick');
    if (!button) return;
    const row = button.closest('.task');
    button.disabled = true;
    row.classList.add('done');
    try {
      await api(`/tasks/${button.dataset.id}/complete`, { method: 'PATCH' });
      if (onDone) onDone(button.dataset.id);
    } catch (error) {
      row.classList.remove('done');
      button.disabled = false;
      alert(t('The task was not saved. Try again.'));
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
  if (sameDay(date, addDays(0))) return t('Today');
  if (sameDay(date, addDays(1))) return t('Tomorrow');
  return new Date(date).toLocaleDateString(dateLang, { weekday: 'long', day: 'numeric' });
}

function isBeforeToday(date) {
  return new Date(date) < addDays(0);
}

// tasks of today + the late ones
function todayTasks(tasks) {
  return tasks.filter(task => sameDay(task.dueDate, new Date()) || (isBeforeToday(task.dueDate) && !task.isCompleted));
}

showMenu();
