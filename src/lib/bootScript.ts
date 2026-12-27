/**
 * Runs in <head> before any of the app's own code, so it must be plain old
 * JavaScript (no arrow functions, const or ?.) that every phone understands.
 * It fixes the things that would stop the app from starting at all.
 */
export const bootScript = `
(function () {
  // 1. Storage. With cookies blocked, and in some in-app browsers, just
  // reading localStorage throws or gives null, which crashed the whole app.
  // Give it one that lasts for this page instead.
  function memoryStorage() {
    var data = {};
    var has = Object.prototype.hasOwnProperty;
    return {
      get length() { return Object.keys(data).length; },
      key: function (i) { var k = Object.keys(data)[i]; return k === undefined ? null : k; },
      getItem: function (k) { return has.call(data, k) ? data[k] : null; },
      setItem: function (k, v) { data[k] = String(v); },
      removeItem: function (k) { delete data[k]; },
      clear: function () { data = {}; }
    };
  }
  var names = ['localStorage', 'sessionStorage'];
  for (var i = 0; i < names.length; i++) {
    var works = false;
    try { works = !!window[names[i]]; if (works) window[names[i]].getItem('sesh'); } catch (e) { works = false; }
    if (!works) {
      try {
        Object.defineProperty(window, names[i], { configurable: true, value: memoryStorage() });
      } catch (e) {}
    }
  }

  // 2. Small features that older phones are missing and Next does not add.
  try {
    if (typeof globalThis === 'undefined') window.globalThis = window;
    if (!Object.hasOwn) {
      Object.defineProperty(Object, 'hasOwn', {
        configurable: true, writable: true,
        value: function (o, k) { return Object.prototype.hasOwnProperty.call(o, k); }
      });
    }
    if (!window.queueMicrotask) {
      window.queueMicrotask = function (fn) {
        Promise.resolve().then(fn).catch(function (e) { setTimeout(function () { throw e; }); });
      };
    }
  } catch (e) {}

  // 3. Recovery. If one of the app's files fails to download the page looks
  // fine but never comes alive. Reload once, then offer a button.
  function reloadOnce() {
    try {
      if (navigator.onLine === false) return false;
      // Never twice in a row, even where storage does not last.
      if (performance.navigation && performance.navigation.type === 1) return false;
      var last = Number(sessionStorage.getItem('sesh-reloaded'));
      if (last && Date.now() - last < 60000) return false;
      sessionStorage.setItem('sesh-reloaded', String(Date.now()));
    } catch (e) { return false; }
    window.location.reload();
    return true;
  }
  window.__seshReloadOnce = reloadOnce;

  // When React hits an error it cannot handle it empties the page, and its
  // error screen is one more download that may fail too.
  function isBlank() {
    return !document.body || !document.body.innerText.trim();
  }
  // Files this page needs that have not arrived. Part of the page can be alive
  // while the rest waits for one of these for good.
  var missing = {};
  function neededHere(el) {
    // Script tags that came with the page. The ones the app adds later carry
    // this attribute.
    if (!el.hasAttribute('data-webpack')) return true;
    // Of those, the server lists the page's own files in its inline scripts.
    // A file it does not list was being fetched ahead for some other page.
    var name = el.src.split('?')[0].split('/').pop();
    var scripts = document.getElementsByTagName('script');
    for (var i = 0; i < scripts.length; i++) {
      if (!scripts[i].src && scripts[i].text.indexOf(name) !== -1) return true;
    }
    return false;
  }
  function offerReload() {
    if (window.__seshReady && !isBlank()) {
      if (!Object.keys(missing).length) return;
      // The error screen is up and has its own button.
      if (document.body.innerText.indexOf('Something broke') !== -1) return;
    }
    if (!document.body || document.getElementById('sesh-stuck')) return;
    var bar = document.createElement('div');
    bar.id = 'sesh-stuck';
    bar.setAttribute('role', 'status');
    bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:12px;z-index:10000;padding:14px 16px;border-radius:16px;background:#111;color:#fff;font:14px/1.4 sans-serif;text-align:center;box-shadow:0 8px 24px rgba(0,0,0,.4)';
    bar.appendChild(document.createTextNode('Sesh is having trouble starting. Check your connection, then '));
    var button = document.createElement('button');
    button.type = 'button';
    button.style.cssText = 'color:#ff8c5f;font:inherit;font-weight:700;text-decoration:underline;background:none;border:0;padding:8px 4px';
    button.appendChild(document.createTextNode('reload'));
    button.onclick = function () { window.location.reload(); };
    bar.appendChild(button);
    document.body.appendChild(bar);
  }
  function ownScript(e) {
    var el = e.target;
    return el && el.tagName === 'SCRIPT' && String(el.src).indexOf('/_next/') !== -1 ? el.src : '';
  }
  window.addEventListener('error', function (e) {
    var src = ownScript(e);
    if (!src || !neededHere(e.target)) return;
    missing[src] = 1;
    if (window.__seshReady || !reloadOnce()) setTimeout(offerReload, 4000);
  }, true);
  // On document: unlike errors, a script's load event never reaches window.
  document.addEventListener('load', function (e) {
    var src = ownScript(e);
    if (!src || !missing[src]) return;
    // It arrived on a second try.
    delete missing[src];
    removeBar();
  }, true);
  // Starting is not enough to take the bar away: part of the page may still be
  // waiting for a file that never came.
  function removeBar() {
    var bar = document.getElementById('sesh-stuck');
    if (bar && window.__seshReady && !Object.keys(missing).length) bar.parentNode.removeChild(bar);
  }
  window.__seshStarted = function () {
    window.__seshReady = true;
    removeBar();
  };
  function checkAfterError() {
    setTimeout(function () {
      // Still arriving is not the same as emptied.
      if (document.readyState !== 'loading' && isBlank() && !reloadOnce()) offerReload();
    }, 1500);
    // Again, in case React emptied the page after the first look.
    setTimeout(function () { if (isBlank()) offerReload(); }, 5000);
  }
  window.addEventListener('error', checkAfterError);
  window.addEventListener('unhandledrejection', checkAfterError);
  setTimeout(offerReload, 25000);
})();
`;
