const slides = document.getElementById('slides');
const dots = document.getElementById('dots');

function slide(plant, tasks) {
  const list = tasks.filter(task => task.plantId === plant.id);
  const more = list.length - 2;
  return `
    <section class="slide">
      <img src="${plantPhoto(plant.id)}" alt="">
      <div class="slide-text">
        <a class="slide-name" href="plant.html?id=${plant.id}">
          <h1 class="${plant.name.length > 9 ? 'long' : ''}">${clean(plant.name)}</h1>
          <span class="round">${icon('next')}</span>
        </a>
        <p class="${plant.status === 'healthy' ? 'good' : ''}">${statusTitles[plant.status] || clean(plant.status)}</p>
        <ul>${list.length
          ? list.slice(0, 2).map(task => taskRow(task)).join('')
          : '<li class="task"><div><small>' + t('Nothing to do today') + '</small></div></li>'}</ul>
        ${more > 0 ? `<a class="more" href="tasks.html">${t('{0} more today', more)}</a>` : ''}
      </div>
    </section>`;
}

const firstSlide = `
  <section class="slide">
    <img src="img/dahlia.jpg" alt="">
    <div class="slide-text">
      <h1 class="long">${t('Is your plant sick?')}</h1>
      <p class="good">${t('Take a photo and Nabta finds the problem.')}</p>
      <a class="button white" href="scan.html">${t('Scan my first plant')}</a>
    </div>
  </section>`;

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

async function loadHome() {
  try {
    const plants = await getPlants();
    const { tasks } = await api('/tasks/week');
    const today = todayTasks(tasks);
    // the plant that needs us the most comes first
    plants.sort((a, b) => a.healthScore - b.healthScore);
    slides.innerHTML = plants.length ? plants.map(plant => slide(plant, today)).join('') : firstSlide;
  } catch (error) {
    console.error(error);
    slides.innerHTML = `
      <section class="slide"><div class="slide-text"><h1 class="long">${t('No connection')}</h1>
      <p>${t('Check that the server is running, then open the page again.')}</p></div></section>`;
  }
  watchSlides();
}

loadHome();
listenTasks(slides);
