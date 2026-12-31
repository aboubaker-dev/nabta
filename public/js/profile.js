const get = id => document.getElementById(id);

// the flower shows the health of the whole garden
const flower = startFlower(get('flower'), { mood: 'healthy', life: 1, size: 1.25, x: lang === 'ar' ? -0.24 : 0.24, y: -0.05 });

const allBadges = [
  { code: 'FIRST_SCAN', icon: 'scan', name: t('First scan'), how: t('Scan a plant now') },
  { code: 'PLANT_SAVED', icon: 'plants', name: t('Plant doctor'), how: t('Heal a sick plant') },
  { code: 'STREAK_7', icon: 'sun', name: t('7 days'), how: t('Do a task 7 days in a row') }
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
    get('email').textContent = t('{0}, since {1}', user.email, new Date(user.createdAt).toLocaleDateString(dateLang, { month: 'long', year: 'numeric' }));
    for (const key in stats) countTo(get(key), stats[key]);

    const days = user.lastActiveAt && new Date(user.lastActiveAt) >= addDays(-1) ? user.streakDays : 0;
    const mine = user.badges.map(badge => badge.code);
    get('badges').innerHTML = allBadges.map(badge => `
      <li class="${mine.includes(badge.code) ? 'won' : ''}">
        <span>${icon(badge.icon)}</span><b>${badge.name}</b>
        <small>${mine.includes(badge.code) ? t('You have it') : badge.code === 'STREAK_7' && days ? t('Day {0} of 7', days) : badge.how}</small>
      </li>`).join('');

    const plants = await getPlants();
    const sick = plants.filter(plant => plant.status !== 'healthy').length;
    const score = plants.length ? Math.round(plants.reduce((sum, plant) => sum + plant.healthScore, 0) / plants.length) : 0;
    get('ring').innerHTML = healthRing(score);
    get('health').textContent = !plants.length ? t('Scan your first plant to start.')
      : sick === 0 ? t('All your plants are healthy.')
      : t('{0} of {1} need your help.', sick, plants.length);
    if (plants.length) flower.set({ life: score / 100, mood: score < 70 ? 'thirsty' : 'healthy' });
  } catch (error) {
    get('name').textContent = t('No connection');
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
      <button class="button">${t('Save')}</button>
      <button type="button" class="button soft close">${t('Cancel')}</button>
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
      button.textContent = t('Saved');
      setTimeout(() => sheet.close(), 700);
    } catch (error) {
      button.disabled = false;
      form.querySelector('.error').textContent = error.status === 403 ? t('The old password is wrong.') : t('It was not saved. Try again.');
    }
  });
}

get('changeName').addEventListener('click', () => openForm(t('Change my name'), `
  <div class="field">${icon('user')}<input name="name" aria-label="${t('Name')}" value="${clean(get('name').textContent)}" minlength="2" required autocomplete="name"></div>`,
  '/auth/me', answer => showName(answer.name)));

get('changePassword').addEventListener('click', () => openForm(t('Change my password'), `
  <div class="field">${icon('lock')}<input name="oldPassword" type="password" placeholder="${t('Old password')}" aria-label="${t('Old password')}" required autocomplete="current-password"></div>
  <div class="field">${icon('lock')}<input name="newPassword" type="password" placeholder="${t('New password (6 or more)')}" aria-label="${t('New password')}" minlength="6" required autocomplete="new-password"></div>`,
  '/auth/password'));

const showDark = () => get('dark').setAttribute('aria-checked', document.documentElement.dataset.theme === 'dark');
get('dark').addEventListener('click', () => { changeTheme(); showDark(); });
showDark();

// Language: the button of the other language reloads the app
for (const button of get('languages').children) {
  button.setAttribute('aria-pressed', button.dataset.lang === lang);
  button.addEventListener('click', () => { if (button.dataset.lang !== lang) changeLang(button.dataset.lang); });
}

get('logout').addEventListener('click', logout);

loadProfile();
