const id = new URLSearchParams(location.search).get('id');
const box = document.getElementById('plant');

async function loadPlant() {
  try {
    const { plant } = await api('/plants/' + id);
    photos[plant.id] = plant.photo;
    const lastScan = plant.scans[0];
    const tasks = plant.tasks.filter(task => !task.isCompleted);

    box.innerHTML = `
      <div class="cover">
        <img src="${plantPhoto(plant.id)}" alt="">
        <a class="round" href="plants.html" aria-label="Back">${icon('back')}</a>
        <button class="round right" id="trash" aria-label="Delete this plant">${icon('trash')}</button>
      </div>
      <div class="details">
        <div class="title">
          <div><h1>${clean(plant.name)}</h1><p class="${plant.status === 'healthy' ? '' : 'bad'}">${statusTitles[plant.status] || clean(plant.status)}</p></div>
          ${healthRing(plant.healthScore)}
        </div>
        ${lastScan ? `<p class="diagnosis">${clean(lastScan.diagnosis)}</p>` : ''}
        ${checkList(plant, lastScan ? lastScan.checksJson : {})}
        <a class="button" href="scan.html?plant=${plant.id}">${icon('scan')}Scan again</a>

        ${tasks.length ? `<h2>Tasks</h2>
        <ul>${tasks.map(task => taskRow({ ...task, plant }, dayName(task.dueDate))).join('')}</ul>` : ''}

        <h2>History</h2>
        <ol class="history">${plant.scans.map(scan => `
          <li>
            <small>${new Date(scan.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>
            <b>${clean(scan.diagnosis)}</b>
            <span>${scan.healthScore}</span>
          </li>`).join('')}
        </ol>
      </div>`;
    document.getElementById('trash').addEventListener('click', () =>
      askDelete(plant.id, plant.name, () => location.replace('plants.html')));
  } catch (error) {
    box.innerHTML = '<p class="empty">Plant not found. <a href="plants.html">My plants</a></p>';
  }
}

loadPlant();
listenTasks(box);
