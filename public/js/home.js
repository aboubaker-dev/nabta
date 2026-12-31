const home = document.getElementById('home');
const title = document.getElementById('title');
let plants = [], today = [];

// a card has the color of its problem: blue for water, coral for insects
function card(plant) {
  return `
    <a class="card ${mood(plant)}" href="plant.html?id=${plant.id}">
      <img src="${plantPhoto(plant.id)}" alt="">
      <div>
        <span><h2>${clean(plant.name)}</h2><p>${statusTitles[plant.status] || clean(plant.status)}</p></span>
        <b aria-label="${t('Health {0} out of 100', plant.healthScore)}">${plant.healthScore}</b>
      </div>
    </a>`;
}

const firstPlant = `
  <div class="first">
    <img src="img/dahlia.jpg" alt="">
    <h2>${t('Is your plant sick?')}</h2>
    <p>${t('Take a photo and Nabta finds the problem.')}</p>
    <a class="button" href="scan.html">${icon('scan')}${t('Scan my first plant')}</a>
  </div>`;

function showTitle() {
  const sick = plants.filter(plant => plant.status !== 'healthy').length;
  title.textContent = !plants.length ? t('Your garden starts here')
    : sick === 0 ? t('All your plants are healthy.')
    : sick === 1 ? t('1 plant needs you')
    : t('{0} plants need you', sick);
}

function showCount() {
  document.getElementById('count').textContent = t('{0} of {1} done', today.filter(task => task.isCompleted).length, today.length);
}

function showHome() {
  showTitle();
  if (!plants.length) { home.innerHTML = firstPlant; return; }
  const nameOf = task => clean((plants.find(plant => plant.id === task.plantId) || {}).name);
  // what is left comes first, and the plant that needs us the most
  const place = task => plants.findIndex(plant => plant.id === task.plantId);
  const list = [...today].sort((a, b) => a.isCompleted - b.isCompleted || place(a) - place(b));
  home.innerHTML = `
    <div class="cards">${plants.map(card).join('')}</div>
    <div class="block-title"><h2>${t('Today')}</h2>${today.length ? '<span id="count"></span>' : ''}</div>
    <ul class="white">${list.length
      ? list.slice(0, 5).map(task => taskRow(task, nameOf(task))).join('')
      : `<li class="task"><div><b>${t('Nothing to do today')}</b></div></li>`}</ul>
    ${list.length > 5 ? `<div class="block-title"><a href="tasks.html">${t('{0} more today', list.length - 5)}</a></div>` : ''}`;
  if (today.length) showCount();
}

async function loadHome() {
  try {
    const [{ user }, all, { tasks }] = await Promise.all([api('/auth/me'), getPlants(), api('/tasks/week')]);
    document.getElementById('hello').textContent = t('Hello {0}', user.name);
    document.getElementById('me').textContent = [...user.name.trim()][0].toUpperCase();
    // the plant that needs us the most comes first
    plants = all.sort((a, b) => a.healthScore - b.healthScore);
    today = todayTasks(tasks);
    showHome();
  } catch (error) {
    console.error(error);
    title.textContent = t('No connection');
    home.innerHTML = `<p class="empty">${t('Check that the server is running, then open the page again.')}</p>`;
  }
}

loadHome();

listenTasks(home, function (id) {
  today.find(task => task.id === id).isCompleted = true;
  showCount();
});
