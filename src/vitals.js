// Fixed brushwork, drawn once. Health and breath move beneath the gilt edges.
export const vitals = `
<div class="hp">
  <svg class="wash" viewBox="0 0 322 63" preserveAspectRatio="none" aria-hidden="true">
    <defs>
      <linearGradient id="inkWash" x2="1" y2=".12">
        <stop stop-color="#0b1a20"/><stop offset=".78" stop-color="#08191e" stop-opacity=".96"/>
        <stop offset="1" stop-color="#061821" stop-opacity=".52"/>
      </linearGradient>
      <linearGradient id="oldGold" x2=".88" y2=".28">
        <stop stop-color="#e2c792"/><stop offset=".36" stop-color="#ae8656"/>
        <stop offset=".78" stop-color="#ffedba"/><stop offset="1" stop-color="#bb9559"/>
      </linearGradient>
    </defs>
    <path fill="#132227" opacity=".56" d="M7 13L1 8Q72 -1 175 6L130 3 282 6 257 7 313 10 301 18 321 20 300 27 316 30 286 36 311 39 279 44 293 49 245 56 268 56Q189 62 129 57L154 61 21 58 5 60 14 53 1 52 6 37 0 20Z"/>
    <path fill="url(#inkWash)" d="M12 9L51 5 33 8 Q124 4 213 8L278 7 260 10 308 12 296 16 318 15 300 20 316 24 289 30 309 33 294 38 303 41 282 46 296 48 252 52 257 54 182 55 221 57 89 55 103 57 20 55 10 57 11 51 5 53 7 42 3 36 7 31 3 26 7 12Z"/>
    <g fill="url(#oldGold)">
      <path d="M15 9L82 5 63 7 176 7 41 8ZM202 6L286 7 294 9 220 7ZM8 16L14 11 10 23ZM16 54L41 53 158 56 60 55 77 57ZM188 55L278 51 252 55Z"/>
      <path d="M298 28l3 -4 3 4-3 4ZM307 26l4 -.8-2 2ZM297 40l11 -2-9 3Z"/>
    </g>
    <path fill="none" stroke="#eac88b" opacity=".55" stroke-width=".75" d="M34 12L33 47M11 31L28 30M285 12l10 4-6 2 6 4-12 7"/>
    <path fill="#0c1619" d="M293 10l19 -2-12 4ZM9 11L4 28 2 25ZM22 57L101 59 75 60Z"/>
    <path fill="#0a1b20" d="M258 30Q296 34 315 33L295 40 306 45 276 51 261 52Z"/>
    <path fill="url(#oldGold)" d="M306 29L320 31 304 33Z M266 54L291 48 283 52Z"/>
  </svg>
  <span class="lifeLabel">血</span>
  <svg class="lifeTrack" viewBox="0 0 248 19" preserveAspectRatio="none" role="meter" aria-label="生命" aria-valuemin="0" aria-valuemax="100">
    <defs>
      <linearGradient id="cinnabar" x2="0" y2="1">
        <stop stop-color="#ffae79"/><stop offset=".23" stop-color="#fa6947"/>
        <stop offset=".69" stop-color="#d8362a"/><stop offset="1" stop-color="#8e181c"/>
      </linearGradient>
      <clipPath id="lifeCut"><path d="M0 4Q51 2 107 4L235 3 248 7 242 10 246 11 232 15 84 14 0 16Z"/></clipPath>
    </defs>
    <path fill="#351e21" stroke="url(#oldGold)" stroke-width="1.1" d="M-2 2Q63 1 111 2L236 1 249 6 246 9 250 12 232 17 90 16 -2 18Z"/>
    <g clip-path="url(#lifeCut)">
      <rect class="lag" width="248" height="19" fill="#ffd38a"/>
      <g class="now">
        <rect width="248" height="19" fill="url(#cinnabar)"/>
        <path fill="#ffd8a9" opacity=".64" d="M0 4L80 3 142 5 109 5 79 4.6 16 6ZM176 4L236 3 223 5Z"/>
        <path fill="#902120" opacity=".55" d="M5 15L84 11 59 13 181 13 120 16Z"/>
        <path fill="#ffe2ad" d="M245 3L248 1V18L243 16 245 13 242 14Z"/>
      </g>
    </g>
  </svg>
  <div class="breath">
    <span class="qiLabel">气</span>
    <div class="qiTrack" role="meter" aria-label="气" aria-valuemin="0">
      <div class="qiNow"></div><div class="qiFull"></div><div class="qiTicks"></div>
    </div>
    <div class="dashCount"><kbd>K</kbd><b></b></div>
  </div>
  <div class="transform" role="meter" aria-label="化蝶" aria-valuemin="0" aria-valuemax="100">
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <path fill="#091c21" fill-opacity=".96" d="M3 25L-10 20 6 20Q17 -2 36 3Q56 5 61 24L59 23C66 44 47 62 32 61Q9 61 4 43L-8 43 4 38 -9 35 3 31Z"/>
      <path fill="url(#oldGold)" d="M-11 27L1 25 7 15 3 29 -15 31Z M-16 42L3 36Q6 54 24 60Q7 58 1 39Z"/>
      <g fill="none">
        <path stroke="url(#oldGold)" stroke-width=".9" d="M1 33Q7 -1 38 2M42 3C58 8 65 27 61 39M49 56Q22 74 6 45"/>
        <circle cx="32" cy="32" r="25.5" stroke="#546261" stroke-width="2"/>
        <circle class="chargeRing" cx="32" cy="32" r="25.5" pathLength="100" transform="rotate(-90 32 32)" stroke="url(#oldGold)" stroke-width="3.3" stroke-dasharray="100" stroke-dashoffset="100"/>
      </g>
      <g id="leftWing">
        <path fill="currentColor" d="M31 32Q23 18 10 16Q11 30 20 32L16 34Q14 40 22 44L20 51Q30 44 31 36Z"/>
        <path fill="none" stroke="#152c31" stroke-width="1.15" d="M31 34Q20 28 12 19M22 32L31 34 21 42M24 29L16 28M24 29L20 22"/>
        <path fill="#fff2c7" d="M14 22l3 1 1 2-3-1ZM20 36l4-1-3 3Z"/>
      </g>
      <use href="#leftWing" transform="translate(64 0) scale(-1 1)"/>
      <path fill="none" stroke="#f9dfaa" stroke-width="1.3" d="M32 43V31Q32 26 26 24M32 32Q32 26 38 24"/>
      <path fill="#ffe3a8" d="M32 1L35 6 32 9 29 6Z"/>
    </svg>
    <kbd>U</kbd>
  </div>
</div>
<div class="yao" role="group"><div class="bottles"></div><kbd>H</kbd><small>药尽</small></div>`;

// The empty vessel retains the painted glass, with a fine edge at its neck and foot.
export const vial = `<u><svg viewBox="0 0 84 120" aria-hidden="true">
  <path fill="#153c47" fill-opacity=".56" stroke="#c3d8d4" stroke-width="3"
    d="M30 29L47 29Q45 44 59 49A37 37 0 0 1 54 113L52 117 24 117 22 113A37 37 0 0 1 17 49Q32 44 30 29Z"/>
  <path fill="#9ad2d5" fill-opacity=".58" d="M9 78Q15 113 48 111Q17 118 9 91Z M57 58Q73 67 67 86Q66 69 57 58Z"/>
  <path stroke="#e0c599" stroke-width="3" d="M27 33H49M28 40H48"/>
</svg></u>`;
