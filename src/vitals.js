// 一笔 · pressure and dry edges are drawn once in the same 417-unit space
// as the preview. The two clips move over the brushwork as values change.
import { TUNE } from './combat/tuning.js';

const round = (n) => Math.round(n * 100) / 100;
const ink = '#08161d',
  ivory = '#fff5d6';
const stroke = (d, fill, opacity = 1) => `<path d="${d}" fill="${fill}" opacity="${opacity}"/>`;

// A calligraphic stroke, including the fine trailing fibres. The irregularity
// is local and deterministic, so drawing this can never change a fight's RNG.
function nib(left, length, mid, pressure, grain, lean = 0, steps = 96) {
  const top = [],
    bottom = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps,
      x = left + length * t,
      y = mid(t),
      width = pressure(t);
    for (const side of [-1, 1]) {
      const u = t * 32 + 1 + side * 10;
      const rough =
        grain *
        (0.53 * Math.sin(3.8 * u) + 0.36 * Math.cos(7.619 * u) + 0.17 * Math.sin(22.2 * u) + 0.21 * Math.cos(39 * u));
      (side < 0 ? top : bottom).push(
        `${round(x + side * lean * width)},${round(y + side * Math.max(0, width + rough))}`,
      );
    }
  }
  return 'M' + top.join(' ') + ' ' + bottom.reverse().join(' ') + 'Z';
}

function pressure(points) {
  return (t) => {
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i],
        [start, value] = points[i - 1];
      if (t > x) continue;
      const a = (t - start) / (x - start);
      return value + (y - value) * a * a * (3 - 2 * a);
    }
    return points.at(-1)[1];
  };
}

const lifeWidth = 303;
const lifeMid = (t) => 26 - 3.2 * Math.sin(2 * Math.PI * t + 0.38) - 8.2 * t ** 4;
const lifeNib = pressure([
  [0, 3.7],
  [0.013, 5.9],
  [0.045, 6.3],
  [0.14, 4.95],
  [0.39, 4.2],
  [0.68, 3.58],
  [0.82, 3.75],
  [0.923, 3.1],
  [1, 0.12],
]);
const lifeBody = nib(0, lifeWidth, lifeMid, lifeNib, 0.36, -0.42, 121);
const lifeBack = nib(-4, lifeWidth + 8, lifeMid, (t) => lifeNib(t) + 1.7 + 1.1 * (1 - t), 0.83, -0.5, 118);
const strand = (a, b, y0, y1, bend, width, fill, opacity) =>
  stroke(
    nib(
      a * lifeWidth,
      (b - a) * lifeWidth,
      (t) => lifeMid(a + (b - a) * t) + y0 + (y1 - y0) * t + Math.sin(t * Math.PI) * bend,
      (t) => width * Math.sin(t * Math.PI) ** 0.77,
      0.09,
      0,
      19,
    ),
    fill,
    opacity,
  );
const dry = Array.from({ length: 15 }, (_, i) => {
  const u = i / 14,
    z = Math.sin(i * 37);
  return (
    strand(-0.014 + z * 0.028, 0.06 + 0.17 * u, -6 + 13 * u, 4 * z, u * 2.3 - 1, 0.6 + 0.13 * z, 'currentColor', 0.83) +
    strand(0.18 + ((0.15 * i) % 1) * 0.32, 0.6 + 0.17 * z, u * 4.8 - 0.18, 4.4 + z, z * 1.54, 0.39, ink, 0.09)
  );
}).join('');

// The top brush starts at x=29, the staggered lower stroke at x=46.
const health = `<svg class="lifeTrack" viewBox="9 7 340 33" role="meter" aria-label="生命" aria-valuemin="0" aria-valuemax="100">
  <defs>
    <linearGradient id="moonWhite" x2="0" y2="1">
      <stop stop-color="#ded5b8"/><stop offset=".34" stop-color="#fffbee"/><stop offset=".66" stop-color="#fffdf2"/><stop offset="1" stop-color="#efe5c9"/>
    </linearGradient>
    <linearGradient id="lostRed" x2="0" y2="1"><stop stop-color="#eb8d52"/><stop offset="1" stop-color="#cb3e28"/></linearGradient>
    <clipPath id="lostInk"><rect class="lag" width="303" height="45"/></clipPath>
    <clipPath id="aliveInk"><path class="now" d="M-17 0H303V13l-3 4 4 1-1 2 2 2-2 1 2 1-3 2 3 1-4 2 3 2-3 3 2 5v5H-17Z"/></clipPath>
  </defs>
  <g transform="translate(29 0)">
    <g class="lifeShadow">
      ${stroke(lifeBack, ink, 0.64)}
      ${strand(-0.064, 0.27, -0.8, -8, -2.01, 1.8, ink, 0.64)}
      ${strand(-0.05, 0.18, 7, 0, -1.8, 0.83, ink, 0.5)}
      ${strand(-0.026, 0.31, 9, 5, 1.3, 2, ink, 0.62)}
      ${strand(-0.033, 0.25, -6, -8, -2.7, 0.52, ink, 0.73)}
      ${strand(0.23, 0.91, 6, 5, 0.35, 0.57, ink, 0.64)}
      ${strand(0.29, 1.042, 7, 0, 1, 0.95, ink, 0.5)}
      ${strand(0.76, 1.046, -3, -2, -1.9, 0.67, ink, 0.85)}
      <path fill="${ink}" opacity=".68" d="M-13 33l1.6-1.9 1 1.3-2 1.4ZM-9 26l-.6-1 2.7.5-.6 1.2ZM-5 19l1-1 1 .9-1 .7ZM4 16l1-1 1 1-1 .8ZM296 14l1 1-1 .2Z"/>
    </g>
    <g clip-path="url(#lostInk)" class="wound">${stroke(lifeBody, 'url(#lostRed)')}</g>
    <g clip-path="url(#aliveInk)" class="lifeFill">
      ${stroke(lifeBody, 'url(#moonWhite)')}${dry}
      ${strand(0.055, 0.18, -5, -1, -0.86, 0.44, ink, 0.31)}
      ${strand(0.27, 0.925, 4.4, 2.8, 0.83, 0.44, ink, 0.42)}
      ${strand(0.077, 0.31, -6.2, -4, -0.5, 0.51, ink, 0.52)}
      ${strand(0.58, 0.99, -2.3, -0.16, -1.1, 0.19, ink, 0.36)}
      ${strand(0.85, 0.989, -2.1, 0, -0.45, 0.36, ink, 0.55)}
      ${strand(0.767, 0.965, 3.7, 2, 0.09, 0.47, ink, 0.56)}
      ${strand(0.5, 1.032, -4.2, -1, -2, 0.56, 'currentColor', 0.93)}
      ${strand(0.83, 1.046, 2, 0.3, 2, 0.47, 'currentColor', 0.88)}
    </g>
    ${strand(-0.031, 0.32, -4.5, -8, -1.1, 0.33, ivory, 0.57)}
    ${strand(0.72, 1.047, 5.9, -1, 0.8, 0.47, ivory, 0.86)}
    <path class="lifeEnd" d="M-1 -4L.3 -3 -1 2 -2.4 3Z" fill="#ffda91"/>
  </g>
</svg>`;
export const endAt = (v) => `translate(${round(v * lifeWidth)}px, ${round(lifeMid(v))}px)`;

const qiWidth = 267;
const qiMid = (t) => 48 - 1.4 * Math.sin(t * 2 * Math.PI + 0.7) - 4.3 * t;
const qiNib = pressure([
  [0, 1.35],
  [0.03, 3.35],
  [0.52, 2.99],
  [0.91, 2.7],
  [1, 0.1],
]);

// Generate this geometry only when the capacity changes. Any remainder
// beyond the last paid dash is a thin unsegmented extension of the wash.
export function qiBrush(max) {
  const portion = TUNE.dash / max;
  const whole = Math.floor(max / TUNE.dash) * portion,
    width = qiWidth * whole;
  const mid = (t) => qiMid(t * whole);
  const mark = nib(0, width, mid, qiNib, 0.16, -0.3);
  const under = nib(-1.8, width + 3, mid, (t) => qiNib(t) + 1.34, 0.3, -0.3);
  const extra = qiWidth - width;
  let tail = '',
    back = '';
  if (max % TUNE.dash) {
    const y = (t) => qiMid(whole + (1 - whole) * t);
    tail = stroke(
      nib(width + 1, extra - 1, y, (t) => 0.96 + 0.38 * Math.sin(Math.PI * t), 0, 0, 10),
      '#a6e7dc',
      0.92,
    );
    back = stroke(
      nib(width, extra + 1, y, (t) => 2.1 + 0.38 * Math.sin(Math.PI * t), 0, 0, 10),
      '#0e2a30',
      0.84,
    );
  }
  let ticks = '';
  for (let cost = TUNE.dash; cost < max; cost += TUNE.dash) {
    const u = cost / max,
      y = qiMid(u);
    ticks += `<i class="${cost + TUNE.dash > max ? 'tail' : ''}" style="left:${u * 100}%;top:${round(((y - 48) * 100) / 12)}%"></i>`;
  }
  const art = `<g transform="translate(46 0)">
    ${stroke(under, '#061f26', 0.82)}${back}
    <g clip-path="url(#hasQi)">${stroke(mark, 'currentColor', 0.78)}${tail}</g>
    <g clip-path="url(#canCross)">${stroke(mark, 'url(#jade)')}</g>
    <path d="M82 52Q181 45 267 48Q196 46 82 52" fill="#c3ebe1" opacity=".5"/>
  </g>`;
  return { art, ticks };
}

const breath = `<div class="breath">
  <svg class="qiTrack" viewBox="16 37 331 22" role="meter" aria-label="气" aria-valuemin="0">
    <defs>
      <linearGradient id="jade" x2="0" y2="1">
        <stop stop-color="#e0fff6"/><stop offset=".5" stop-color="#85e7d7"/><stop offset="1" stop-color="#49b9b3"/>
      </linearGradient>
      <clipPath id="hasQi"><rect class="qiNow" y="32" width="267" height="31"/></clipPath>
      <clipPath id="canCross"><rect class="qiFull" y="32" width="267" height="31"/></clipPath>
    </defs>
    <g class="qiBrush"></g>
  </svg>
  <div class="qiTicks"></div><span class="qiLabel">气</span>
  <div class="dashCount"><kbd>K</kbd><b></b></div>
</div>`;

const arc = 'M-12 -18C9 -31 28 -13 22 4 C18 18 1 26 -14 16';
const butterfly = `<div class="transform" role="meter" aria-label="化蝶" aria-valuemin="0" aria-valuemax="100">
 <svg viewBox="-30 -30 60 60">
  <path d="M-19 11Q-38 -10 -12 -21Q8 -34 22 -9Q30 10 9 21L-10 20Q12 17 14 0Q11 -15 -3 -16Q-25 -12 -19 11" fill="#0e242b" opacity=".46"/>
  <g fill="none" stroke-linecap="round">
    <path d="M-22 -11Q-8 -28 8 -22Q25 -16 23 2Q20 21 0 22" stroke="#10323a" stroke-width="1.7" opacity=".68"/>
    <path d="${arc}" stroke="#ffeed1" opacity=".49"/>
    <path class="chargeRing" d="${arc}" stroke="#ffd587" stroke-width="2.1" pathLength="100" stroke-dasharray="100" stroke-dashoffset="100"/>
  </g>
  <circle cx="19" cy="-18" r="1.1" fill="#ffe2a7"/><circle cx="-19" cy="14" r="1" fill="#f2deac"/>
 </svg>
 <kbd>U</kbd>
</div>`;

export const vitals = `<div class="hp">${health}${breath}${butterfly}</div>
<div class="yao" role="group"><div class="bottles"></div><kbd>H</kbd><small>药尽</small></div>`;

// The empty vessel retains the painted glass, with a fine edge at its neck and foot.
export const vial = `<u><svg viewBox="0 0 84 120" aria-hidden="true">
  <path fill="#153c47" fill-opacity=".56" stroke="#c3d8d4" stroke-width="3"
    d="M30 29L47 29Q45 44 59 49A37 37 0 0 1 54 113L52 117 24 117 22 113A37 37 0 0 1 17 49Q32 44 30 29Z"/>
  <path fill="#9ad2d5" fill-opacity=".58" d="M9 78Q15 113 48 111Q17 118 9 91Z M57 58Q73 67 67 86Q66 69 57 58Z"/>
  <path stroke="#e0c599" stroke-width="3" d="M27 33H49M28 40H48"/>
</svg></u>`;
