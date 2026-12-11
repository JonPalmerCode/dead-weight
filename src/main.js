import { Game } from './core/Game.js';

const canvas = document.getElementById('view');
const overlay = document.getElementById('overlay'), go = document.getElementById('go'), bar = document.querySelector('#loadbar i');
const game = new Game(canvas); window.__game = game;

game.init((p) => { bar.style.width = (p * 100) + '%'; }).then(() => {
  go.textContent = 'Click to play';
  game.start();
  overlay.addEventListener('click', () => { overlay.classList.add('hidden'); canvas.focus(); game.sound.unlock(); }, { once: true });
  canvas.addEventListener('mousedown', () => game.sound.unlock());
  window.__ready = true;
}).catch((e) => { go.textContent = 'Failed to start: ' + e.message; console.error(e); });
