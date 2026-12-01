// Member 3: home page, browse all active vitrines (FR5)
async function main() {
  await initPage(); // public page: guests are welcome

  const box = document.getElementById('vitrines');
  try {
    const vitrines = await api.get('/api/vitrines');
    box.innerHTML = vitrines.length
      ? vitrines.map(vitrineCardHTML).join('')
      : '<p class="empty">No vitrines are open yet.</p>';
  } catch (err) {
    box.innerHTML = `<p class="empty">${escapeHtml(err.message)}</p>`;
  }
}

main();
