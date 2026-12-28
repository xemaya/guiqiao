// One row of buttons that also answers to the keys.
export class Menu {
  constructor(g) {
    this.g = g;
    this.btns = null;
    this.sel = 0;
  }

  open(btns, act, { back, move, selected = 0, navigate } = {}) {
    this.navigate = navigate;
    this.back = back;
    this.move = move;
    this.btns = btns;
    this.sel = Math.min(Math.max(0, selected), btns.length - 1);
    btns.forEach((b, i) => {
      // A fade leaves old DOM buttons on screen briefly. Ignore late mouse
      // events and repeated clicks once this row has closed or been replaced.
      b.onmouseenter = () => {
        if (this.btns !== btns) return;
        this.choose(i);
      };
      b.onfocus = () => {
        if (this.btns === btns) this.choose(i);
      };
      b.onclick = () => {
        if (this.btns !== btns) return;
        this.g.snd.unlock();
        this.close();
        act(b.dataset.a);
      };
    });
    this.mark();
  }

  close() {
    this.btns = null;
    this.back = this.move = this.navigate = null;
  }

  choose(i) {
    if (this.sel === i) return;
    this.g.ui?.titleScreen?.sync();
    this.sel = i;
    this.mark();
    this.move?.();
  }

  mark() {
    this.btns.forEach((b, i) => {
      b.classList.toggle('sel', i === this.sel);
      b.setAttribute?.('aria-current', String(i === this.sel));
    });
  }

  // -> true: a menu is open and the key was for it
  key(k, w) {
    if (!this.btns) return false;
    const n = this.btns.length;
    if (!n) return true;
    // The circular button jumps in play but backs out of a PS5 menu.
    const sony = w === 'pad' && this.g.input.ps5;
    const circle = sony && k === 'jump';
    if (this.back && (k === 'pause' || circle || (k === 'dash' && w === 'pad' && !sony))) {
      const back = this.back;
      this.close();
      back();
      return true;
    }
    if (circle) return true;
    if (this.navigate && ['l', 'r', 'u', 'd'].includes(k)) {
      this.choose(this.navigate(this.sel, k));
      return true;
    }
    if (k === 'u' || k === 'l') this.choose((this.sel + n - 1) % n);
    if (k === 'd' || k === 'r') this.choose((this.sel + 1) % n);
    if (sony ? k === 'dash' : k === 'ok' || k === 'atk' || (k === 'jump' && w !== 'u')) this.btns[this.sel].click();
    return true;
  }
}
