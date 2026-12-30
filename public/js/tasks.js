needLogin();

const week = document.getElementById('week');
const later = document.getElementById('later');

async function loadTasks() {
  try {
    await getPlants(); // for the photos
    const { tasks } = await api('/tasks/week');

    week.innerHTML = '';
    for (let i = 0; i < 7; i++) {
      const day = addDays(i);
      const list = i === 0 ? todayTasks(tasks) : tasks.filter(task => sameDay(task.dueDate, day));
      const name = i === 0 ? 'Today' : day.toLocaleDateString('en-GB', { weekday: 'long' });

      week.innerHTML += `
        <section class="day ${i === 0 ? 'now' : ''} ${list.length ? '' : 'free'}">
          <h2><span>${name}</span><b>${day.getDate()}</b></h2>
          ${list.length ? `<ul class="task-list">${list.map(taskRow).join('')}</ul>` : '<p>Nothing to do</p>'}
        </section>`;
    }

    const others = tasks.filter(task => new Date(task.dueDate) >= addDays(7));
    document.getElementById('laterTitle').hidden = others.length === 0;
    later.innerHTML = others.map(taskRow).join('');
  } catch (error) {
    document.getElementById('message').textContent = 'The tasks could not be loaded.';
  }
}

loadTasks();
listenTasks(week, loadTasks);
listenTasks(later, loadTasks);
