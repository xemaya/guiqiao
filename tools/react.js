// Does answering the flash work? A hand that presses `r` seconds after the light: white = J, red = K toward the foe.
// usage in the page: eval(bot.js); eval(react.js); react([0.2, 0.27])
// react([]) measures instead: seconds from each flash to the blow if she just stands there
window.react = (times, only) => {
  const { g } = bot,
    p = g.player,
    out = [],
    FX = Object.getPrototypeOf(g.fx),
    PL = Object.getPrototypeOf(p);
  let gl = null,
    foil = 0;
  g.fx.glint = function (x, y, c, r) {
    if (!this.mute) gl = { red: c[1] < 0.5 };
    return FX.glint.call(this, x, y, c, r);
  };
  p.parried = function (d, s, f) {
    foil++;
    g.fx.mute = 1;
    PL.parried.call(this, d, s, f);
    g.fx.mute = 0;
  };
  const soldier = (k, mv, d) => () => {
    const special = ['chop', 'hook', 'ward'].includes(k);
    bot.set(0, 0);
    if (special) bot.play(1100, 'ding');
    else bot.play(9999);
    // Keep the strike test isolated from the road, its stones and neighboring enemies.
    g.rules = [];
    g.foes = [];
    g.groups = [];
    g.bossFoe = null;
    const e = g.spawn({ k, x: p.x + d, y: 0, f: -1 }, true);
    e.awake = true;
    e.to('fight');
    e.lastMove = mv;
    e[mv]();
  };
  const boss = (id, mv, d) => () => {
    bot.set(0, 0);
    const b = bot.boss(id);
    b.halt();
    b.onBreak && b.onBreak();
    g.haz = [];
    g.shots = [];
    g.waves = [];
    b.x = b.mid;
    p.reset(b.mid - d, 0);
    p.ctl = true;
    b.st = 'fight';
    b.force = mv;
    b.next(0.02);
  };
  const cases = {
    '枪 刺': soldier('spear', 'thrust', 200),
    '枪 冲': soldier('spear', 'charge', 340),
    '枪 跳': soldier('spear', 'leap', 260),
    '锤 扫': soldier('brute', 'sweep', 190),
    '锤 砸': soldier('brute', 'slam', 190),
    '扇 旋': soldier('fan', 'whirl', 230),
    '骨 劈': soldier('chop', 'cleave', 170),
    '骨 横剁': soldier('chop', 'swipe', 170),
    '钩 耙': soldier('hook', 'rake', 150),
    '环 砸': soldier('ward', 'slam', 190),
    '环 扫': soldier('ward', 'sweep', 190),
    '伶人 穿袖': boss('four', 'stab', 300),
    '伶人 枪': boss('four', 'spear', 260),
    '伶人 回旋': boss('four', 'whirl', 240),
    '伶人 地袖': boss('four', 'sweep', 260),
    '纸鸢 爪': boss('kun', 'claw', 260),
    '纸鸢 俯冲': boss('kun', 'dive', 300),
    '庖丁 奏刀': boss('ding', 'zou', 240),
    '庖丁 批郤': boss('ding', 'pi', 240),
    '庖丁 族节': boss('ding', 'zu', 220),
    '庖丁 导窾': boss('ding', 'dao', 320),
    '庖丁 桑林': boss('ding', 'sang', 260),
    '另一只 连斩': boss('paper', 'combo', 200),
    '另一只 穿': boss('paper', 'pass', 300),
    '另一只 背后': boss('paper', 'behind', 260),
  };
  for (const [name, mk] of Object.entries(cases)) {
    if (only && !name.includes(only)) continue;
    if (!times.length) {
      const L = [];
      for (let k = 0; k < 4; k++) {
        mk();
        gl = null;
        g.god = false;
        p.hp = 100;
        let t0 = -1,
          r = '没中';
        for (let i = 0; i < 260; i++) {
          g.update(1 / 60);
          if (gl) {
            t0 = i;
            gl = null;
          }
          if (p.hp < 100) {
            r = t0 < 0 ? '无闪光' : ((i - t0) / 60).toFixed(2);
            break;
          }
        }
        L.push(r);
      }
      out.push(name + ' ' + L.join(' '));
      continue;
    }
    for (const r of times) {
      let f = 0,
        hit = 0,
        pass = 0,
        none = 0;
      const N = 6;
      for (let k = 0; k < N; k++) {
        mk();
        gl = null;
        foil = 0;
        let w = -1,
          red = 0;
        g.god = false;
        p.hp = 100;
        for (let i = 0; i < 260; i++) {
          g.update(1 / 60);
          if (gl && w < 0) {
            w = i + Math.round(r * 60);
            red = gl.red;
          }
          if (i === w) {
            const e = g.bossFoe && !g.bossFoe.gone ? g.bossFoe : g.foes.find((q) => !q.lamp && !q.gone);
            if (e) p.f = Math.sign(e.x - p.x) || p.f;
            bot.set(red ? p.f : 0, 0);
            p.press(red ? 'dash' : 'atk');
          }
          if (i === w + 6) bot.set(0, 0);
          const E = g.bossFoe || g.foes.find((q) => !q.lamp && !q.gone);
          if (foil || p.hp < 100 || p.perfectT > 0 || (w > 0 && i > w + 30) || (w > 0 && E && E.st === 'hurt')) break;
        }
        if (foil) f++;
        else if (p.perfectT > 0) pass++;
        else if (p.hp < 100) hit++;
        else none++;
      }
      out.push(`${name} ${r}s: 格${f} 穿${pass} 躲开或打断${none} 挨${hit}`);
    }
  }
  delete g.fx.glint;
  delete p.parried;
  bot.set(0, 0);
  return out.join('\n');
};
