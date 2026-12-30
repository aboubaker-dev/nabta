needLogin();

async function loadPlants() {
  const box = document.getElementById('plants');
  try {
    const plants = await getPlants();
    box.innerHTML = plants.length
      ? plants.map(plantCard).join('')
      : '<p class="empty">No plants yet. Press the green button to scan your first one.</p>';
  } catch (error) {
    box.innerHTML = '<p class="error">The plants could not be loaded.</p>';
  }
}

loadPlants();
