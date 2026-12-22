// Runs before the page is drawn, so a saved dark theme does not flash light first.
(function () {
  var saved = null
  try { saved = localStorage.getItem('btr-theme') } catch { /* storage blocked: follow the system */ }
  var dark = saved ? saved === 'dark' : matchMedia('(prefers-color-scheme: dark)').matches
  document.documentElement.dataset.theme = dark ? 'dark' : 'light'
})()
