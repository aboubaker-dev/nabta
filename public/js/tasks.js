const strip = document.getElementById('strip');
const list = document.getElementById('list');
const message = document.getElementById('message');
let plants = [];
let tasks = [];
let chosen = 0; // 0 is today, 7 is "after this week"

function tasksOf(number) {
  if (number === 0) return todayTasks(tasks); // with the late ones
  if (number === 7) return tasks.filter(task => new Date(task.dueDate) >= addDays(7));
  return tasks.filter(task => sameDay(task.dueDate, addDays(number)));
}

const isOpen = task => !task.isCompleted;

function showStrip() {
  strip.innerHTML = [0, 1, 2, 3, 4, 5, 6].map(number => {
    const date = addDays(number);
    const open = tasksOf(number).filter(isOpen).length;
    return `
      <button data-day="${number}" class="${number === chosen ? 'now' : ''}" aria-label="${dayName(date)}, ${open} tasks">
        ${date.toLocaleDateString('en-GB', { weekday: 'short' })}<b>${date.getDate()}</b>${open ? `<i>${open}</i>` : ''}
      </button>`;
  }).join('');
}

function showTitle() {
  const day = tasksOf(chosen);
  const done = day.length - day.filter(isOpen).length;
  document.getElementById('title').textContent = chosen === 7 ? 'After this week' : dayName(addDays(chosen));
  if (!day.length) message.textContent = 'Nothing to do';
  else if (done === day.length) message.textContent = 'All done. Your plants thank you!';
  else message.textContent = `${done} of ${day.length} done`;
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
      ? '<p class="empty">Scan a plant and its tasks come here.</p>'
      : `<p class="empty">Your plants can rest.${next ? ` <button data-day="${next}">See the next tasks</button>` : ''}</p>`);
  } else if (chosen !== 7 && tasksOf(7).some(isOpen)) {
    boxes.push('<button class="link" data-day="7">After this week</button>');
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
  showTitle();
});

async function loadTasks() {
  try {
    plants = await getPlants();
    tasks = (await api('/tasks/week')).tasks;
    show(0);
  } catch (error) {
    message.textContent = 'The tasks could not be loaded.';
  }
}

loadTasks();
