// 最后的半寸. The two poses belong to the film. No distance check, timeout
// or action left over from the duel can decide which one we see.
import { Rule } from '../../rules/rule.js';
import { BREAK, MOUTH } from './place.js';
import { labels } from '../../controller.js';

export const HERE = MOUTH - 62,
  THERE = BREAK - 112;
const answers = [
  ['l', '归鞘', '让满城的人散去'],
  ['k', '接刀', '留下来，替他守梦'],
];
const underline =
  '<svg viewBox="0 0 180 11" aria-hidden="true"><path d="M0 7 Q55 1 107 4 T180 5 Q151 7 109 7 Q50 5 9 8 L23 6 Z M20 9 Q61 5 95 8 Q60 7 20 9Z"/></svg>';

export class Half extends Rule {
  constructor(g, level) {
    super(g, level);
    this.halfway = true;
    this.on = false;
  }

  begin(him) {
    const g = this.g;
    this.him = him;
    this.on = true;
    g.scn.choice = this;
    this.elapsed = 0;
    this.readyAt = 0.75;
    this.free = false;
    this.selected = null;
    this.selectedAt = undefined;
    this.lapel = [MOUTH - 100, 75];
    g.combat.queued = 0;
    g.player.buf = {};
    g.player.freshAttack = 0;
    const box = (this.box = document.createElement('section'));
    box.className = 'bridgeChoice';
    box.setAttribute('aria-label', '最后的半寸');
    box.innerHTML =
      answers
        .map(
          ([id, name, sub], i) =>
            `<button class="answer" type="button" data-a="${id}" aria-pressed="false"><span><i aria-hidden="true">${i ? '›' : '‹'}</i>${name}${underline}</span><small>${sub}</small></button>`,
        )
        .join('') +
      '<div class="chooseGuide"><span></span><button type="button" class="accept" aria-live="polite"></button></div>';
    const [left, right, ok] = box.querySelectorAll('button');
    this.options = [left, right];
    this.ok = ok;
    this.guide = box.querySelector('.chooseGuide span');
    this.options.forEach((btn, i) => {
      btn.onclick = () => this.choose(answers[i][0]);
    });
    ok.onclick = () => this.accept();
    this.sync();
    g.ui.el.insertBefore(box, g.ui.veil);
  }

  close() {
    this.on = false;
    this.box?.remove();
    this.box = null;
  }

  step(dt) {
    if (!this.on) return;
    const g = this.g,
      input = g.input;
    this.elapsed += dt;
    this.lapel[0] = MOUTH - g.scn.page.mouth.out - 83;
    if (
      !this.free &&
      this.elapsed >= this.readyAt &&
      !input.dir &&
      !Object.values(input.h).some(Boolean) &&
      !Object.values(input.pad).some(Boolean)
    ) {
      this.free = true;
      this.readyAt = this.elapsed;
      this.sync();
    } else if (labels(input) !== this.pad) this.sync();
    const p = g.player;
    if (p.seams.length) p.seams.length = 0;
    p.hp = p.maxHp;
    p.mp = p.maxMp;
    g.hintNow = null;
  }

  actor(b) {
    this.g.scn.page.posture(b, null);
  }

  sync() {
    const pad = (this.pad = labels(this.g.input));
    this.box.classList.toggle('ready', this.free);
    this.box.classList.toggle('picked', !!this.selected);
    this.options.forEach((btn, i) => {
      btn.disabled = !this.free;
      const active = this.selected === answers[i][0];
      btn.classList.toggle('chosen', active);
      btn.setAttribute('aria-pressed', String(active));
    });
    this.guide.textContent = this.free ? '←  →  选择' : '松开按键后选择';
    this.ok.disabled = !this.selected;
    const name = answers.find(([k]) => k === this.selected)?.[1] || '';
    this.ok.innerHTML = `<kbd>${pad?.accept || 'Enter'}</kbd> 确认${name}`;
  }

  choose(id) {
    if (!this.on || !this.free || this.g.mode !== 'play' || this.selected === id) return;
    this.selected = id;
    this.selectedAt = this.elapsed;
    this.sync();
    this.g.sfx('qing', id === 'l' ? 2 : 4);
  }

  accept() {
    if (!this.on || !this.free || !this.selected || this.g.mode !== 'play') return;
    const g = this.g;
    this.close();
    g.player.ctl = false;
    g.player.vx = 0;
    g.scn.page.holdingThrough = this.selected === 'l';
    g.beat('end:' + this.selected, this.him);
  }

  key(k, device) {
    if (!this.free) return;
    if (k === 'l' || k === 'r') return this.choose(k === 'l' ? 'l' : 'k');
    if (device === 'pad') {
      // One controller packet may contain both a direction and the last
      // dialogue press. Wait for a separate confirmation edge.
      if (this.elapsed !== this.selectedAt && k === (this.g.input.ps5 ? 'dash' : 'jump')) this.accept();
    } else if (k === 'ok' && device !== 'view') this.accept();
  }
}
