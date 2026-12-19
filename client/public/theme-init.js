(function () {
  try {
    if (localStorage.getItem('kirayanama-theme') === 'dark') document.documentElement.classList.add('dark');
  } catch (e) {}
})();
