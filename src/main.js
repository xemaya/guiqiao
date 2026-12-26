import { Game } from './game.js';
import { CLEAR } from './detail.js';

window.__g = new Game(document.getElementById('c'));
const hd =
  (typeof DETAIL_BUILD !== 'undefined' && DETAIL_BUILD) || new URLSearchParams(location.search).get('hd') === '1';
if (hd && window.__g.r.gl) window.__g.r.setDetail(CLEAR);
