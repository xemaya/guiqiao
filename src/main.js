import { Game } from './game.js';
import { CLEAR, CLASSIC } from './detail.js';

const option = new URLSearchParams(location.search).get('hd');
const clear = option === null ? typeof DETAIL_BUILD !== 'undefined' && DETAIL_BUILD : option === '1';
const game = (window.__g = new Game(document.getElementById('c'), clear ? CLEAR : CLASSIC));
addEventListener('fullscreenchange', () => game.ui.titleScreen?.sync());

// Same Q switch as the rehearsal. Both modes use the installed sheets, so
// changing the render budget never reloads a chapter or touches a save.
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyQ' || e.ctrlKey || e.altKey || e.metaKey || e.repeat || !game.r.gl) return;
  if (e.target?.matches?.('input,textarea,select,[contenteditable=true]')) return;
  game.r.setDetail(game.r.detail === CLEAR ? CLASSIC : CLEAR);
  game.ui.titleScreen?.sync();
});
