// Kademeli sesli alarm (Web Audio). Ses dosyası kullanılmaz.
// Tarayıcılar sesi ancak kullanıcı bir yere tıkladıktan sonra başlatmaya izin verir.

const DESEN = {
  1: { aralik: 0, notalar: [[880, 0.12]] },                                   // dikkat: tek kısa bip (yalnız geçişte)
  2: { aralik: 1600, notalar: [[988, 0.16], [0, 0.08], [988, 0.16]] },        // alarm: çift bip, tekrarlı
  3: { aralik: 900, notalar: [[1175, 0.12], [0, 0.05], [1175, 0.12], [0, 0.05], [1175, 0.12]] }, // kaptan: üçlü, hızlı
};

export class AlarmSesi {
  constructor() {
    this.ctx = null;
    this.acik = true;
    this.seviye = 0;
    this.zamanlayici = null;
  }

  /** Kullanıcı etkileşiminde çağrılmalı. */
  hazirla() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  ayarla(acik) {
    this.acik = acik;
    if (!acik) this.durdur();
    else this.seviyeAyarla(this.seviye, true);
  }

  seviyeAyarla(seviye, zorla = false) {
    if (seviye === this.seviye && !zorla) return;
    const yukseldi = seviye > this.seviye;
    this.seviye = seviye;
    this.durdur();
    if (!this.acik || !seviye) return;
    const d = DESEN[seviye];
    if (yukseldi || zorla) this.cal(d.notalar);
    if (d.aralik) this.zamanlayici = setInterval(() => this.cal(d.notalar), d.aralik);
  }

  durdur() {
    if (this.zamanlayici) clearInterval(this.zamanlayici);
    this.zamanlayici = null;
  }

  cal(notalar) {
    if (!this.ctx || this.ctx.state !== 'running') return;
    let t = this.ctx.currentTime + 0.02;
    for (const [frekans, sure] of notalar) {
      if (frekans) {
        const osc = this.ctx.createOscillator();
        const kazanc = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.value = frekans;
        kazanc.gain.setValueAtTime(0, t);
        kazanc.gain.linearRampToValueAtTime(0.12, t + 0.01);
        kazanc.gain.setValueAtTime(0.12, t + sure - 0.02);
        kazanc.gain.linearRampToValueAtTime(0, t + sure);
        osc.connect(kazanc).connect(this.ctx.destination);
        osc.start(t);
        osc.stop(t + sure + 0.02);
      }
      t += sure;
    }
  }
}
