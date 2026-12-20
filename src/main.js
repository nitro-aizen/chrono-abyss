import { Game } from './game.js';

const boot = document.getElementById('boot'); const bar = document.getElementById('boot-progress'); const status = document.getElementById('boot-status'); const fatal = document.getElementById('fatal');
function showFatal(err) { console.error(err); if (fatal) { fatal.classList.remove('hidden'); fatal.innerHTML = '<div><h2>WebGL 2 could not start</h2><p>' + String(err?.message || err).replace(/[<>]/g, '') + '</p><p>Use a current desktop browser with hardware acceleration enabled, then reload.</p></div>'; } if (boot) boot.classList.add('hidden'); }
function hasWebGL() { try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch (e) { return false; } }

async function start() {
  if (!hasWebGL()) { showFatal(new Error('This browser or device has no WebGL support.')); return; }
  const game = new Game(document.getElementById('game-canvas')); window.__game = game;
  try {
    await game.init((p, label) => { if (bar) bar.style.width = Math.round(Math.max(0.02, Math.min(1, p)) * 100) + '%'; if (status) status.textContent = label ? label : 'Waking the archive…'; });
    if (bar) bar.style.width = '100%'; if (status) status.textContent = 'Archive awake.';
    await new Promise((r) => setTimeout(r, 420));
    if (boot) { boot.style.transition = 'opacity .6s ease'; boot.style.opacity = '0'; setTimeout(() => boot.classList.add('hidden'), 650); }
  } catch (err) { showFatal(err); }
}
start();
