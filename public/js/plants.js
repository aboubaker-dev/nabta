const box = document.getElementById('plants');
const count = document.getElementById('count');

function showCount() {
  const number = box.querySelectorAll('.plant').length;
  count.textContent = number ? `${number} ${number === 1 ? 'plant' : 'plants'}` : '';
  if (!number) box.innerHTML = '<p class="empty">No plants yet. Press the green button to scan your first one.</p>';
}

async function loadPlants() {
  try {
    const plants = await getPlants();
    box.innerHTML = plants.map(plantCard).join('');
    showCount();
  } catch (error) {
    box.innerHTML = '<p class="error">The plants could not be loaded.</p>';
  }
}

box.addEventListener('click', function (event) {
  const button = event.target.closest('.remove');
  if (!button) return;
  const card = button.closest('.plant');
  askDelete(button.dataset.id, button.dataset.name, () => {
    card.classList.add('leaving');
    setTimeout(() => { card.remove(); showCount(); }, 450);
  });
});

loadPlants();
