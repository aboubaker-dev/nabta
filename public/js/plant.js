needLogin();

const id = new URLSearchParams(location.search).get('id');
const box = document.getElementById('plant');

async function loadPlant() {
  try {
    const { plant } = await api('/plants/' + id);
    photos[plant.id] = plant.photo;
    const lastScan = plant.scans[0];
    const tasks = plant.tasks.filter(task => !task.isCompleted);

    box.innerHTML = `
      <div class="photo">
        <img src="${plantPhoto(plant.id)}" alt="">
        <a class="round" href="plants.html" aria-label="Back">${icon('back')}</a>
      </div>
      <div class="details">
        <div class="title">
          <div><h1>${clean(plant.name)}</h1><p>${clean(plant.scientificName)}</p>${statusBadge(plant.status)}</div>
          ${healthRing(plant.healthScore)}
        </div>
        ${checkTiles(plant, lastScan ? lastScan.checksJson : {})}
        ${lastScan ? `<p class="advice">${icon('plants')}<b>${clean(lastScan.diagnosis)}</b></p>` : ''}

        ${tasks.length ? `<h2>Tasks</h2>
        <ul class="task-list">${tasks.map(task => taskRow({ ...task, plant })).join('')}</ul>` : ''}

        <h2>History</h2>
        <ol class="history">${plant.scans.map(scan => `
          <li>
            <small>${new Date(scan.createdAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })}</small>
            <b>${clean(scan.diagnosis)}</b>
            <span>${scan.healthScore}</span>
          </li>`).join('')}
        </ol>
        <a class="button" href="scan.html?plant=${plant.id}">${icon('scan')}Scan again</a>
      </div>`;
  } catch (error) {
    box.innerHTML = '<p class="empty">Plant not found. <a href="plants.html">My plants</a></p>';
  }
}

loadPlant();
listenTasks(box, loadPlant);
