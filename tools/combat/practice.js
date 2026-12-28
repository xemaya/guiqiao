// Harness for a single player. Only this entrypoint can pre-fill the ultimate or try rank presets.
import { Game } from '../../src/game.js';
import { Display } from '../../src/display.js';
import dingLevel from '../../src/dreams/ding/level.js';
import { CLASSIC, CLEAR } from '../../src/detail.js';
import { seed } from '../../src/util.js';
import { TUNE as T } from '../../src/combat/tuning.js';
import { labels, padKeys } from '../../src/controller.js';

const $ = (s) => document.querySelector(s);
const rooms = [
  ['试气', '连按 K 穿行四次，再按 L。气条回满一格就能再穿。'],
  ['白格', '白色横星消失前，面向来刀按 J。重新出刀可精准格。'],
  ['迎红', '红色双斜线合拢时，朝对手按 K。穿准会退气并留下金痕。'],
  ['返箭', '箭头出现空心圈，等它靠近再按 J 斩回。'],
  ['庖丁', '四连破刃　破刃后按住 ↓ + J　最后沿金缝 K，按 L 收刀。'],
  ['化蝶', '化蝶　两轻一重　·　按 U 发动　·　R 重来'],
];

class Practice extends Game {
  async boot() {
    this.fast = true;
    this.challenge = false;
    this.mode = 'boot';
    this.hush = true;
    this.book = this.save.book = { seen: {}, slips: {}, drunk: 3 };
    this.save.game = {};
    this.save.keep = () => {};
    this.save.put = (state) => {
      this.save.game = state;
    };
    this.ui.title.innerHTML = '<p>研墨…</p>';
    const { files: art, extra, samples } = JSON.parse($('#art').textContent);
    this.snd.samples = samples;
    if (HAS_SHORE) {
      this.shore = await import('../../src/dreams/haoliang/scene.js');
      await this.shore.loadHaoliang(this.r, (key) => extra[key]);
    }
    this.ui.chapter = () => {};
    $('#art').remove();
    const blobs = [];
    await this.r.load(Object.keys(art), (key) => {
      const bytes = Uint8Array.from(atob(art[key]), (s) => s.charCodeAt(0));
      const href = URL.createObjectURL(new Blob([bytes], { type: 'image/webp' }));
      blobs.push(href);
      return href;
    });
    for (const url of blobs) URL.revokeObjectURL(url);
    if (Object.keys(art).some((key) => !this.r.tex[key])) throw Error('贴图未载入');
    const deck = (this.deck = document.createElement('div'));
    deck.id = 'practice';
    deck.innerHTML = `<nav>${rooms
      .map(([s], i) => '<button data-room="' + i + '"><i>' + (i + 1) + '</i>' + s + '</button>')
      .join('')}</nav>
      <div class="settings"><button id="detail" aria-pressed="true" title="切换原版和清晰画面，保持当前战斗">Q　清晰</button><button id="mute">M　静音</button><button id="levels">成长试算</button><button id="reset">R　重来</button><button id="pause">Esc　暂停</button></div>
      <div class="stats"><span id="life"></span><b id="breath"></b></div>
      <div class="note"><span id="instruction"></span></div>
      <footer></footer>
      <div id="sheet" hidden><div><h2></h2><p></p>
      <button id="resume">继续</button><button id="again">R　重来</button></div></div>`;
    document.body.append(deck);
    this.ui.title.innerHTML = '';
    this.ui.title.style.opacity = 0;
    this.ui.show(true);
    this.stage.cleared = () => this.stopRoom('已断柱');
    this.flow.leave = () => this.stopRoom('收势');
    this.roomButtons = [...deck.querySelectorAll('nav button')];
    this.roomButtons.forEach((b, i) => {
      b.onclick = () => this.room(i);
    });
    for (const k of ['#again', '#reset']) $(k).onclick = () => this.room(this.current);
    $('#detail').onclick = () => {
      const clear = this.r.detail !== CLEAR;
      this.r.setDetail(clear ? CLEAR : CLASSIC);
      $('#detail').textContent = clear ? 'Q　清晰' : 'Q　原版';
      $('#detail').setAttribute('aria-pressed', String(clear));
    };
    $('#mute').onclick = () => this.key('mute');
    $('#pause').onclick = () => this.stopRoom('歇');
    $('#resume').onclick = () => this.resume();
    $('#instruction').onclick = () => {
      if (this.current === 5) this.key('ult');
    };
    $('#levels').onclick = () => {
      this.boost = !this.boost;
      this.room(this.current);
    };
    deck.addEventListener('pointerdown', (e) => e.preventDefault());
    window.addEventListener('keydown', (e) => {
      if (e.repeat || e.altKey || e.metaKey || e.ctrlKey) return;
      const n = '123456'.indexOf(e.key);
      if (n >= 0) this.room(n);
      if (e.code === 'KeyQ') $('#detail').click();
      if (e.code === 'KeyR') this.room(this.current);
      if (e.code === 'KeyG') $('#levels').click();
    });
    this.room(START_BUTTERFLY || location.hash === '#butterfly' ? 5 : 0);
    this.display = new Display(this);
    this.r.onResize = () => this.display.redraw();
  }

  // This rehearsal skips story waits, but should still respect a slow GPU.
  render(real) {
    if (this.fast && this.mode === 'play' && real > 0) this.pace.step(real);
    super.render(real);
  }

  room(index) {
    seed(2125);
    this.tries = 0;
    this.god = false;
    this.current = index;
    this.timer = 0;
    this.menu.close();
    this.mode = 'play';
    this.input.h = {};
    this.input.atk = false;
    this.t = this.freeze = this.acc = this.slow = 0;
    this.ts = 1;
    this.stat = {};
    this.finished = false;
    this.waitForU = false;
    this.ui.card.classList.remove('on');
    this.ui.tell(null);
    const trial = index === 5,
      live = index >= 4;
    // The chapter can grow between rehearsals. Enter at the actual arena,
    // without running story events or waiting for the heavy-blow lesson.
    this.combat.restore({ vitality: this.boost ? 2 : 0, breath: this.boost ? 3 : 0, heavy: true, butterfly: trial });
    this.load('ding', { x: live ? dingLevel().boss.at + 30 : 10350, y: 0 });
    this.rules = this.rules.filter((rule) => rule !== this.beats);
    this.beats = null;
    this.level.mids = [];
    this.groups = [];
    this.foes = [];
    this.words.wait = [];
    this.level.props = [];
    this.level.frames = [];
    for (const tile of this.level.plats) tile.bare = true;
    if (!live && this.shore) {
      this.level.water = -3;
      for (const tile of this.level.plats) tile.hide = true;
      this.dream = { ...this.dream, look: this.shore.haoliangLook };
      this.scn = new this.shore.HaoliangScenery(this.level, {
        origin: 10440,
        state: { props: false, showThreads: false },
      });
    }
    this.level.hints = [];
    this.ui.show(true);
    this.ui.fade(0, 0);
    if (!live) {
      this.level.boss = null;
      this.rules = [];
      this.level.x0 = 8660;
      this.level.x1 = 12600;
      if (index > 0) this.enemy();
    }
    if (trial) {
      this.stage.meet(this.level.boss);
      const b = this.bossFoe;
      b.halt();
      b.onBreak();
      b.x = b.mid + 145;
      b.y = 0;
      b.f = -1;
      b.st = 'fight';
      b.to_('stand');
      b.next(1.3);
      this.player.reset(b.mid - 255, 0);
      this.cam.look = null;
      this.cam.cut(this.player.x);
      this.combat.focus = T.focus.max;
      this.waitForU = true;
    }
    $('#sheet').hidden = true;
    this.instructions();
    this.roomButtons.forEach((b, i) => b.classList.toggle('active', i === index));
    $('#levels').textContent = this.boost ? '恢复初始数值' : '成长试算';
    $('#levels').title = 'G 切换并重开本场。标准 100 / 100，试算 120 / 130。';
    this.deck.classList.remove('fighting', 'casting');
    this.deck.classList.toggle('bossRoom', live);
    this.deck.classList.toggle('showcase', trial);
    this.ui.pops.innerHTML = '';
    if (trial) for (let f = 0; f < 14; f++) super.update(1 / 60);
    this.gauges(0, 0);
  }

  instructions() {
    const keys = labels(this.input),
      pad = padKeys(this.input);
    this.caps = keys;
    const guide = rooms[this.current][1];
    const solo = keys?.guard;
    const answer =
      solo &&
      {
        1: '面向来刀，白锋一亮单按 R1 格挡。',
        3: '箭头出现空心圈，等它靠近再按 R1 弹回。',
        4: '穿过金缝，按 L2 归鞘。破刃后单按 △ 蓄力追击。',
      }[this.current];
    $('#instruction').textContent = answer || (keys ? guide.replace(/\b[JKLUH]\b/g, (k) => keys[k]) : guide);
    const list = keys
      ? ['↔', keys.Space, keys.J, keys.heavy || '↓ ' + keys.J, keys.K, keys.L, keys.H, keys.U]
      : ['A D', 'W', 'J', '↓ J', 'K', 'L', 'H', 'U'];
    const actions = ['移动', '跳', solo ? '斩' : '斩与格', '蓄力', '穿', '归鞘', '药', '化蝶'];
    if (solo) {
      actions.splice(3, 0, '格');
      list.splice(3, 0, solo);
    }
    this.deck.querySelector('footer').innerHTML = actions.map((s, i) => '<kbd>' + list[i] + '</kbd>' + s).join(' ');
    $('#sheet p').innerHTML =
      (pad.guard ? '白光格挡　红光迎穿　空心圈弹回<br>' : '白光用斩　红光迎穿　空心圈斩回<br>') +
      `${pad.name}　${pad.Space} 跳　${pad.J} 斩　${pad.guard ? pad.guard + ' 格　' : ''}${pad.K} 穿　${pad.L} 归鞘　${pad.heavy || '↓ + ' + pad.J} 蓄力　${pad.U} 化蝶`;
  }

  enemy() {
    const far = this.current === 3;
    const dir = this.player.x > 11400 ? -1 : 1;
    this.player.f = dir;
    const e = this.spawn({ k: far ? 'bow' : 'brute', x: this.player.x + (far ? 580 : 204) * dir, f: -dir }, true);
    if (far) {
      e.arrows = 1;
      e.begin = () => e.volley();
    } else e.begin = () => (this.current === 1 ? e.sweep() : e.slam());
  }

  key(k, w) {
    if (!this.deck) return;
    if (k === 'mute') {
      super.key(k, w);
      $('#mute').textContent = this.snd.muted ? 'M　开声' : 'M　静音';
      return;
    }
    if (this.mode === 'pause') {
      if (['pause', 'ok', 'jump', 'atk'].includes(k) || (w === 'pad' && this.input.ps5 && k === 'dash')) this.resume();
      return;
    }
    if (['ult', 'dash', 'atk', 'sheath', 'jump', 'guard', 'heavy'].includes(k)) this.waitForU = false;
    if (k === 'pause' || k === 'blur') {
      this.stopRoom('歇');
      return;
    }
    super.key(k, w);
  }

  stopRoom(label) {
    this.instructions();
    this.mode = 'pause';
    this.combat.queued = 0;
    this.combat.audio.pause();
    this.finished = label !== '歇';
    $('#sheet').hidden = false;
    $('#sheet h2').textContent = label;
    $('#resume').hidden = this.finished;
  }

  resume() {
    if (this.finished) {
      this.room(this.current);
      return;
    }
    $('#sheet').hidden = true;
    this.mode = 'play';
    this.combat.audio.resume();
  }

  onDeath() {
    this.stopRoom('再试一回');
  }

  gauges(real, dt) {
    if (this.deck && this.caps !== labels(this.input)) this.instructions();
    super.gauges(real, dt);
    const p = this.player;
    const hp = '血 ' + Math.ceil(p.hp) + ' / ' + p.maxHp;
    const mp = '气 ' + Math.floor(p.mp) + ' / ' + p.maxMp;
    if ($('#life').textContent !== hp) $('#life').textContent = hp;
    if ($('#breath').textContent !== mp) $('#breath').textContent = mp;
  }

  update(dt) {
    if (this.waitForU && !this.combat.ultimate) {
      this.input.poll();
      if (!this.input.x && !this.input.y && !this.combat.ultimate) return;
      this.waitForU = false;
    }
    super.update(dt);
    if (this.mode !== 'play') return;
    this.timer += dt;
    this.deck.classList.toggle('casting', !!this.combat.ultimate);
    if (this.current > 0 && this.current < 4 && !this.foes.some((e) => !e.gone && !e.lamp) && !this.seq) this.enemy();
    // Only advertise a full gauge before the first press.
    this.deck.classList.toggle('fighting', this.current === 5 ? !this.waitForU : this.current === 4 && this.timer > 5);
  }
}
window.__g = new Practice(document.querySelector('#c'), CLEAR);
