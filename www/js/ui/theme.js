// Tema clar, fosc o el del sistema. Es desa en l'estat (i per tant en el núvol).
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const theme = appState.theme || 'system';
  const dark = theme === 'dark' || (theme === 'system' && darkQuery.matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#1C1B1B' : '#D84315');
  const select = document.getElementById('themeSelect');
  if (select) select.value = theme;
}
function setTheme(theme) { appState.theme = theme; saveState(); applyTheme(); }
applyTheme();
darkQuery.addEventListener('change', applyTheme);
window.addEventListener('load', applyTheme);
