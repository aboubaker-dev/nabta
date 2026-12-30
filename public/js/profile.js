const get = id => document.getElementById(id);

const allBadges = [
  { code: 'FIRST_SCAN', icon: 'scan', name: 'First scan', how: 'Scan a plant' },
  { code: 'PLANT_SAVED', icon: 'plants', name: 'Plant doctor', how: 'Heal a sick plant' },
  { code: 'STREAK_7', icon: 'sun', name: '7 days', how: 'Do a task 7 days in a row' }
];

// the number goes up from 0
function countTo(box, number) {
  const start = performance.now();
  function step(now) {
    const part = calm ? 1 : Math.min(1, (now - start) / 900);
    box.textContent = Math.round(number * part);
    if (part < 1) requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function showName(name) {
  get('name').textContent = name;
  get('letter').textContent = [...name.trim()][0].toUpperCase();
}

async function loadProfile() {
  try {
    const { user, stats } = await api('/auth/me');
    showName(user.name);
    get('email').textContent = `${user.email}, since ${new Date(user.createdAt).toLocaleDateString('en-GB', { month: 'long', year: 'numeric' })}`;
    for (const key in stats) countTo(get(key), stats[key]);

    const days = user.lastActiveAt && new Date(user.lastActiveAt) >= addDays(-1) ? user.streakDays : 0;
    const mine = user.badges.map(badge => badge.code);
    get('badges').innerHTML = allBadges.map(badge => `
      <li class="${mine.includes(badge.code) ? 'won' : ''}">
        <span>${icon(badge.icon)}</span><b>${badge.name}</b>
        <small>${mine.includes(badge.code) ? 'You have it' : badge.code === 'STREAK_7' && days ? `Day ${days} of 7` : badge.how}</small>
      </li>`).join('');

    const plants = await getPlants();
    const sick = plants.filter(plant => plant.status !== 'healthy').length;
    const score = plants.length ? Math.round(plants.reduce((sum, plant) => sum + plant.healthScore, 0) / plants.length) : 0;
    get('ring').innerHTML = healthRing(score);
    get('health').textContent = !plants.length ? 'Scan your first plant to start.'
      : sick === 0 ? 'All your plants are healthy.'
      : `${sick} of ${plants.length} ${sick === 1 ? 'needs' : 'need'} your help.`;
    const best = plants.filter(plant => plant.photo).sort((a, b) => b.healthScore - a.healthScore)[0];
    if (best) get('photo').src = best.photo;
  } catch (error) {
    get('name').textContent = 'No connection';
  }
}

// ---------- Settings ----------
// opens a small form, sends it, then shows that it is saved
function openForm(title, fields, url, onSaved) {
  const sheet = openSheet(`
    <form>
      <h2>${title}</h2>
      ${fields}
      <p class="error" role="alert"></p>
      <button class="button">Save</button>
      <button type="button" class="button soft close">Cancel</button>
    </form>`);
  const form = sheet.querySelector('form');
  form.addEventListener('submit', async function (event) {
    event.preventDefault();
    const button = form.querySelector('.button');
    button.disabled = true;
    try {
      const answer = await api(url, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(Object.fromEntries(new FormData(form)))
      });
      if (onSaved) onSaved(answer);
      button.textContent = 'Saved';
      setTimeout(() => sheet.close(), 700);
    } catch (error) {
      button.disabled = false;
      form.querySelector('.error').textContent = error.status === 403 ? 'The old password is wrong.' : 'It was not saved. Try again.';
    }
  });
}

get('changeName').addEventListener('click', () => openForm('Change my name', `
  <div class="field">${icon('user')}<input name="name" aria-label="Name" value="${clean(get('name').textContent)}" minlength="2" required autocomplete="name"></div>`,
  '/auth/me', answer => showName(answer.name)));

get('changePassword').addEventListener('click', () => openForm('Change my password', `
  <div class="field">${icon('lock')}<input name="oldPassword" type="password" placeholder="Old password" aria-label="Old password" required autocomplete="current-password"></div>
  <div class="field">${icon('lock')}<input name="newPassword" type="password" placeholder="New password (6 or more)" aria-label="New password" minlength="6" required autocomplete="new-password"></div>`,
  '/auth/password'));

const showDark = () => get('dark').setAttribute('aria-checked', document.documentElement.dataset.theme === 'dark');
get('dark').addEventListener('click', () => { changeTheme(); showDark(); });
showDark();

get('logout').addEventListener('click', logout);

loadProfile();
