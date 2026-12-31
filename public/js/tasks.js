const strip = document.getElementById('strip');
const list = document.getElementById('list');
const message = document.getElementById('message');
let plants = [];
let tasks = [];
const flower = startFlower(document.getElementById('flower'), { mood: 'thirsty', life: 0.2, size: 1.2, x: lang === 'ar' ? -0.24 : 0.24, y: -0.06 });
let chosen = 0; // 0 is today, 7 is "after this week"

function tasksOf(number) {
  if (number === 0) return todayTasks(tasks); // with the late ones
  if (number === 7) return tasks.filter(task => new Date(task.dueDate) >= addDays(7));
  return tasks.filter(task => sameDay(task.dueDate, addDays(number)));
}

// Wed, or the Arabic name without its first two letters: it is long
const shortDay = date => date.toLocaleDateString(dateLang, { weekday: 'short' }).replace(/^ال/, '');

const isOpen = task => !task.isCompleted;

function showStrip() {
  strip.innerHTML = [0, 1, 2, 3, 4, 5, 6].map(number => {
    const date = addDays(number);
    const open = tasksOf(number).filter(isOpen).length;
    return `
      <button data-day="${number}" class="${number === chosen ? 'now' : ''}" aria-label="${t('{0}, {1} tasks', dayName(date), open)}">
        ${shortDay(date)}<b>${date.getDate()}</b>${open ? `<i>${open}</i>` : ''}
      </button>`;
  }).join('');
}

function showTitle() {
  const day = tasksOf(chosen);
  const done = day.length - day.filter(isOpen).length;
  document.getElementById('title').textContent = chosen === 7 ? t('After this week') : dayName(addDays(chosen));
  if (!day.length) message.textContent = t('Nothing to do');
  else if (done === day.length) message.textContent = t('All done. Your plants thank you!');
  else message.textContent = t('{0} of {1} done', done, day.length);
  const part = day.length ? done / day.length : 1;
  flower.set({ mood: part === 1 ? 'healthy' : 'thirsty', life: 0.2 + part * 0.8 });
  document.getElementById('progress').style.width = day.length ? `${100 * done / day.length}%` : '0';
}

// one box for each plant, with what it needs that day
function showList() {
  const day = tasksOf(chosen);
  const boxes = plants.filter(plant => day.some(task => task.plantId === plant.id)).map(plant => `
    <section class="plant-tasks">
      <a href="plant.html?id=${plant.id}">
        <img src="${plantPhoto(plant.id)}" alt="">
        <span><h2>${clean(plant.name)}</h2><small class="${plant.status === 'healthy' ? '' : 'late'}">${statusTitles[plant.status] || clean(plant.status)}</small></span>
        ${icon('next')}
      </a>
      <ul>${day.filter(task => task.plantId === plant.id).map(task => taskRow(task, chosen === 7 ? dayName(task.dueDate) : '')).join('')}</ul>
    </section>`);

  // nothing this day: we show the next day with something to do
  if (!boxes.length) {
    const next = [0, 1, 2, 3, 4, 5, 6, 7].find(number => number > chosen && tasksOf(number).some(isOpen));
    boxes.push(plants.length === 0
      ? `<p class="empty">${t('Scan a plant and its tasks come here.')}</p>`
      : `<p class="empty">${t('Your plants can rest.')}${next ? ` <button data-day="${next}">${t('See the next tasks')}</button>` : ''}</p>`);
  } else if (chosen !== 7 && tasksOf(7).some(isOpen)) {
    boxes.push(`<button class="link" data-day="7">${t('After this week')}</button>`);
  }
  list.innerHTML = boxes.join('');
}

function show(number) {
  chosen = number;
  showStrip();
  showTitle();
  showList();
  document.querySelector('main').scrollTo(0, 0);
}

document.querySelector('main').addEventListener('click', function (event) {
  const button = event.target.closest('[data-day]');
  if (button) show(Number(button.dataset.day));
});

listenTasks(list, function (id) {
  tasks.find(task => task.id === id).isCompleted = true;
  showStrip();
  flower.water();
  // the last task: we go up to see the flower open
  if (!tasksOf(chosen).some(isOpen)) document.querySelector('main').scrollTo({ top: 0, behavior: calm ? 'auto' : 'smooth' });
  setTimeout(showTitle, 600);
});

async function loadTasks() {
  try {
    plants = await getPlants();
    tasks = (await api('/tasks/week')).tasks;
    show(0);
  } catch (error) {
    message.textContent = t('The tasks could not be loaded.');
  }
}

loadTasks();
