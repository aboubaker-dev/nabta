needLogin();

async function loadPlants() {
  const box = document.getElementById('plants');
  try {
    const { plants } = await api('/plants');
    box.innerHTML = plants.length
      ? plants.map(plantCard).join('')
      : '<p class="empty card">No plants yet. Scan your first plant!</p>';
  } catch (error) {
    box.innerHTML = '<p class="error">The plants could not be loaded.</p>';
  }
}

loadPlants();
