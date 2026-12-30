needLogin();

const week = document.getElementById('week');
const strip = document.getElementById('strip');

async function loadTasks() {
  try {
    await getPlants(); // for the photos
    const { tasks } = await api('/tasks/week');

    // the 7 days, then everything after
    const days = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(i);
      days.push({
        date,
        name: i === 0 ? 'Today' : date.toLocaleDateString('en-GB', { weekday: 'long' }),
        list: i === 0 ? todayTasks(tasks) : tasks.filter(task => sameDay(task.dueDate, date))
      });
    }

    strip.innerHTML = days.map((day, i) => `
      <a href="#day${day.list.length ? i : 0}" class="${i === 0 ? 'now' : ''} ${day.list.length ? 'busy-day' : ''}">
        ${day.date.toLocaleDateString('en-GB', { weekday: 'short' })}<b>${day.date.getDate()}</b>
      </a>`).join('');

    const after = tasks.filter(task => new Date(task.dueDate) >= addDays(7));
    week.innerHTML = [...days, { name: 'After this week', list: after }].map((day, i) =>
      day.list.length || i === 0 ? `
        <section class="day" id="day${i}">
          <h2>${day.name}</h2>
          ${day.list.length ? `<ul>${day.list.map(task => taskRow(task)).join('')}</ul>` : '<p>Nothing to do today</p>'}
        </section>` : '').join('');
  } catch (error) {
    const message = document.getElementById('message');
    message.textContent = 'The tasks could not be loaded.';
    message.hidden = false;
  }
}

loadTasks();
listenTasks(week);
