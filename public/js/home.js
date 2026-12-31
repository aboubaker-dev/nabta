const slides = document.getElementById('slides');
const dots = document.getElementById('dots');
const place = { y: -0.2, size: 1.02 };
const flower = startFlower(document.getElementById('flower'), { ...place, mood: 'healthy', life: 1 });
let looks = []; // how the flower looks for each plant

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
function lookOf(plant, tasks, i) {
  const list = tasks.filter(task => task.plantId === plant.id), done = list.filter(task => task.isCompleted).length;
  const score = plant.healthScore / 100;
  return { mood: moods[plant.status] ? plant.status : 'healthy', life: score + (1 - score) * 0.8 * (list.length ? done / list.length : 0), turnY: i % 2 ? 0.5 : -0.4, size: place.size };
}

// between two plants, the flower changes under the finger
function followFinger() {
  if (!looks.length) return;
  const at = Math.min(looks.length - 1, Math.abs(slides.scrollLeft) / slides.clientWidth), i = Math.floor(at), part = at - i;
  const a = looks[i], b = looks[i + 1] || a, less = 1 - Math.sin(part * Math.PI) * 0.3;
  flower.jump({ ...a, size: a.size * less }, { ...b, size: b.size * less }, part);
}
slides.addEventListener('scroll', followFinger, { passive: true });

// the visible slide shows its text, and its dot is longer
function watchSlides() {
  const all = [...slides.children];
  dots.innerHTML = all.length > 1 ? all.map(() => '<i></i>').join('') : '';
  const observer = new IntersectionObserver(entries => entries.forEach(entry => {
    entry.target.classList.toggle('on', entry.isIntersecting);
    dots.children[all.indexOf(entry.target)]?.classList.toggle('on', entry.isIntersecting);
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
    looks = plants.map((plant, i) => lookOf(plant, today, i));
    if (looks.length) flower.set(looks[0]);
    else flower.set({ mood: 'thirsty', life: 0.3 });
  } catch (error) {
    console.error(error);
    slides.innerHTML = `
      <section class="slide"><div class="slide-text"><h1 class="long">${t('No connection')}</h1>
      <p>${t('Check that the server is running, then open the page again.')}</p></div></section>`;
  }
  watchSlides();
}

loadHome();

// "Done": the flower drinks
listenTasks(slides, function (id) {
  const task = today.find(one => one.id === id);
  task.isCompleted = true;
  const i = plants.findIndex(plant => plant.id === task.plantId);
  looks[i] = lookOf(plants[i], today, i);
  flower.water();
  setTimeout(() => flower.set(looks[i]), 700);
});
