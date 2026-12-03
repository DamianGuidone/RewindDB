(function () {
  var root = document.documentElement;
  var saved = localStorage.getItem('rewinddocs-theme');
  if (saved) root.setAttribute('data-theme', saved);

  var btn = document.getElementById('themeToggle');
  if (btn) {
    btn.addEventListener('click', function () {
      var next = root.getAttribute('data-theme') === 'light' ? 'dark' : 'light';
      root.setAttribute('data-theme', next);
      localStorage.setItem('rewinddocs-theme', next);
      btn.textContent = next === 'light' ? 'Tema: claro' : 'Tema: oscuro';
    });
    btn.textContent = root.getAttribute('data-theme') === 'light' ? 'Tema: claro' : 'Tema: oscuro';
  }

  var links = Array.prototype.slice.call(document.querySelectorAll('.sidebar nav a'));
  var sections = links
    .map(function (a) { return document.querySelector(a.getAttribute('href')); })
    .filter(Boolean);

  function activate() {
    var current = '';
    sections.forEach(function (section) {
      if (section.getBoundingClientRect().top <= 140) current = section.id;
    });
    links.forEach(function (a) {
      a.classList.toggle('active', a.getAttribute('href') === '#' + current);
    });
  }
  window.addEventListener('scroll', activate, { passive: true });
  activate();
})();
