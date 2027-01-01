(function () {
  try {
    var snap = localStorage.getItem('keystone.snapshot.v1');
    var el = document.getElementById('app');
    if (snap && el) el.innerHTML = snap;
  } catch (error) {}
})();
