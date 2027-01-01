(function () {
  try {
    var prefs = JSON.parse(localStorage.getItem('keystone.ui.prefs.v1') || '{}');
    // Dark is the default. Light, contrast and auto stay available when saved.
    // Auto follows the device light/dark setting.
    var theme = prefs.theme === 'light' || prefs.theme === 'contrast' ? prefs.theme
      : prefs.theme === 'auto' ? (window.matchMedia && window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark')
      : 'dark';
    var root = document.documentElement;
    root.dataset.theme = theme;
    root.dataset.accent = prefs.accent || 'pine';
    root.dataset.fontsize = prefs.fontSize || 'md';
    root.dataset.density = prefs.density || 'comfortable';
    root.dataset.font = prefs.font || 'default';
    root.dataset.motion = prefs.motion === 'subtle' ? 'subtle' : prefs.motion === 'off' || prefs.reduceMotion ? 'off' : 'full';
    root.dataset.contrast = prefs.contrastText ? 'strong' : 'normal';
    root.dataset.underline = prefs.underlineLinks ? 'on' : 'off';
    root.dataset.pattern = prefs.pattern || 'dots';
    root.dataset.corners = prefs.corners || 'round';
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'light' ? '#f3f5f7' : theme === 'dark' ? '#0f141a' : '#000000');
  } catch (error) {}
})();
