// Lock screen: the app itself is stored encrypted (bundle.json). A correct passcode unlocks it, and this phone
// then remembers the unlock key, so the passcode is asked once per phone.
(() => {
  const KEY = 'intervalLockKey1';
  const $ = id => document.getElementById(id);
  const b64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const toB64 = u => btoa(String.fromCharCode(...u));
  let bundle;
  const getBundle = async () => bundle || (bundle = await (await fetch('bundle.json')).json());

  async function open(rawKey) {
    const b = await getBundle();
    const key = await crypto.subtle.importKey('raw', rawKey, 'AES-GCM', false, ['decrypt']);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(b.iv) }, key, b64(b.data));
    return JSON.parse(new TextDecoder().decode(plain));
  }
  async function derive(pass) {
    const b = await getBundle();
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(pass.normalize('NFKC')), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64(b.salt), iterations: b.iter }, base, 256);
    return new Uint8Array(bits);
  }
  function start(app) {
    $('lock').remove();
    const st = document.createElement('style'); st.textContent = app.css; document.head.append(st);
    const sc = document.createElement('script'); sc.textContent = app.js; document.body.append(sc);
  }
  function ask(msg) {
    $('lock').style.display = 'flex'; $('lockmsg').textContent = msg || '';
  }
  $('lock').addEventListener('submit', async e => {
    e.preventDefault();
    const pass = $('code').value.trim(); if (!pass) return;
    $('lockmsg').textContent = 'Opening…';
    try {
      const raw = await derive(pass); const app = await open(raw);
      try { localStorage.setItem(KEY, toB64(raw)); } catch (_) {}
      start(app);
    } catch (_) { $('code').value = ''; ask('That passcode did not open it.'); }
  });
  (async () => {
    let saved = null; try { saved = localStorage.getItem(KEY); } catch (_) {}
    if (saved) { try { return start(await open(b64(saved))); } catch (_) { try { localStorage.removeItem(KEY); } catch (_) {} } }
    ask('');
  })();
})();
