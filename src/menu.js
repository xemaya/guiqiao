// One row of buttons that also answers to the keys.
export class Menu {
  constructor(g) {
    this.g = g;
    this.btns = null;
    this.sel = 0;
  }

  open(btns, act) {
    this.btns = btns;
    this.sel = 0;
    btns.forEach((b, i) => {
      // A fade leaves old DOM buttons on screen briefly. Ignore late mouse
      // events and repeated clicks once this row has closed or been replaced.
      b.onmouseenter = () => {
        if (this.btns !== btns) return;
        this.sel = i;
        this.mark();
      };
      b.onclick = () => {
        if (this.btns !== btns) return;
        this.g.snd.unlock();
        this.btns = null;
        act(b.dataset.a);
      };
    });
    this.mark();
  }

  close() {
    this.btns = null;
  }

  mark() {
    this.btns.forEach((b, i) => b.classList.toggle('sel', i === this.sel));
  }

  // -> true: a menu is open and the key was for it
  key(k, w) {
    if (!this.btns) return false;
    const n = this.btns.length;
    if (k === 'u' || k === 'l') this.sel = (this.sel + n - 1) % n;
    if (k === 'd' || k === 'r') this.sel = (this.sel + 1) % n;
    this.mark();
    if (k === 'ok' || k === 'atk' || (k === 'jump' && w !== 'u')) this.btns[this.sel].click();
    return true;
  }
}
