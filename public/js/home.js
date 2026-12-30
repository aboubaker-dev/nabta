async function showAccount() {
  const { user } = await api('/auth/me');
  const box = document.getElementById('account');
  box.textContent = `Hi ${user.name} (${user.email})`;
  box.hidden = false;
}

async function loadHome() {
  try {
    const plants = await getPlants();
    const { tasks } = await api('/tasks/week');
    const today = todayTasks(tasks);
    document.getElementById('home').hidden = false;

    document.getElementById('plants').innerHTML = plants.length
      ? plants.slice(0, 3).map(plantCard).join('')
      : '<p class="empty card">Your scanned plants will appear here.</p>';
    document.getElementById('today').innerHTML = today.length
      ? today.map(taskRow).join('')
      : '<li class="empty card">Nothing to do today</li>';

    // the plant that needs us the most goes on top
    const sick = plants.filter(p => p.status !== 'healthy').sort((a, b) => a.healthScore - b.healthScore)[0];
    if (sick) {
      const photo = plantPhoto(sick.id);
      if (photo !== 'img/leaf.svg') document.getElementById('heroImage').src = photo;
      document.getElementById('heroTitle').textContent = `${sick.name}: ${statusNames[sick.status] || sick.status}`;
      document.getElementById('heroText').textContent = 'This plant needs you today.';
      document.getElementById('heroButton').textContent = 'See the plant';
      document.getElementById('heroButton').href = 'plant.html?id=' + sick.id;
    }
  } catch (error) {
    console.error(error);
  }
}

if (token) {
  showAccount().catch(console.error);
  loadHome();
  listenTasks(document.getElementById('today'), loadHome);
}
