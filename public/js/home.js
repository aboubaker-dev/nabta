const slides = document.getElementById('slides');
const dots = document.getElementById('dots');
const flower = startFlower(document.getElementById('flower'));

function slide(plant, tasks) {
  const list = tasks.filter(task => task.plantId === plant.id);
  const more = list.length - 2;
  return `
    <section class="slide">
      <div class="slide-text">
        <a class="slide-name" href="plant.html?id=${plant.id}">
          <img src="${plantPhoto(plant.id)}" alt="">
          <div><p class="${plant.status === 'healthy' ? 'good' : ''}">${statusTitles[plant.status] || clean(plant.status)}</p>
          <h1 class="${plant.name.length > 9 ? 'long' : ''}">${clean(plant.name)}</h1></div>
          ${healthRing(plant.healthScore)}
        </a>
        <ul>${list.length
          ? list.slice(0, 2).map(task => taskRow(task)).join('')
          : '<li class="task"><div><small>' + t('Nothing to do today') + '</small></div></li>'}</ul>
        ${more > 0 ? `<a class="more" href="tasks.html">${t('{0} more today', more)}</a>` : ''}
      </div>
    </section>`;
}

const firstSlide = `
  <section class="slide">
    <div class="slide-text">
      <h1 class="long">${t('Is your plant sick?')}</h1>
      <p class="good">${t('Take a photo and Nabta finds the problem.')}</p>
      <a class="button white" href="scan.html">${t('Scan my first plant')}</a>
    </div>
  </section>`;

// a sick plant is a dry flower. Each task of today gives it some life
let shown = 0; // the number of the visible plant
function showFlower() {
  const plant = plants[shown];
  if (!plant) return flower.show('thirsty', 0.3);
  const list = today.filter(task => task.plantId === plant.id), done = list.filter(task => task.isCompleted).length;
  const score = plant.healthScore / 100;
  flower.show(plant.status, score + (1 - score) * 0.8 * (list.length ? done / list.length : 0));
}

// the visible slide shows its text, and its dot is longer
function watchSlides() {
  const all = [...slides.children];
  dots.innerHTML = all.length > 1 ? all.map(() => '<i></i>').join('') : '';
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    entry.target.classList.toggle('on', entry.isIntersecting);
    dots.children[all.indexOf(entry.target)]?.classList.toggle('on', entry.isIntersecting);
    if (entry.isIntersecting && plants.length) { shown = all.indexOf(entry.target); showFlower(); }
  }), { root: slides, threshold: 0.6 });
  all.forEach(one => observer.observe(one));
}

let plants = [], today = [];
async function loadHome() {
  try {
    plants = await getPlants();
    const { tasks } = await api('/tasks/week');
    today = todayTasks(tasks);
    // the plant that needs us the most comes first
    plants.sort((a, b) => a.healthScore - b.healthScore);
    slides.innerHTML = plants.length ? plants.map(plant => slide(plant, today)).join('') : firstSlide;
    showFlower();
  } catch (error) {
    console.error(error);
    slides.innerHTML = `
      <section class="slide"><div class="slide-text"><h1 class="long">${t('No connection')}</h1>
      <p>${t('Check that the server is running, then open the page again.')}</p></div></section>`;
  }
  watchSlides();
}

loadHome();

// "Done": the flower looks better
listenTasks(slides, function (id) {
  today.find(one => one.id === id).isCompleted = true;
  showFlower();
});
