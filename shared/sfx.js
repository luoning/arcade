// ==========================================
// Neon Arcade 共享 Web Audio 音效合成器
// 用法:window.ArcadeSFX.correct() 等;新游戏禁止自建 AudioContext
// ==========================================
window.ArcadeSFX = (() => {
  'use strict';

  let ctx = null;

  function ensure() {
    if (!ctx) {
      try {
        ctx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        return null;
      }
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  function tone(freq, dur, type, gain) {
    const c = ensure();
    if (!c) return;
    try {
      const osc = c.createOscillator();
      const g = c.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      osc.connect(g);
      g.connect(c.destination);
      const t = c.currentTime;
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.start(t);
      osc.stop(t + dur);
    } catch (e) { /* ignore */ }
  }

  return {
    ensure,
    tone,
    correct() { tone(920, 0.07, 'sine', 0.06); },
    wrong() { tone(150, 0.16, 'square', 0.05); },
    win() {
      tone(523.25, 0.12, 'sine', 0.08);
      setTimeout(() => tone(659.25, 0.12, 'sine', 0.08), 110);
      setTimeout(() => tone(783.99, 0.22, 'sine', 0.08), 220);
    },
    select() { tone(660, 0.06, 'sine', 0.05); },
    coin() {
      tone(880, 0.07, 'square', 0.06);
      setTimeout(() => tone(1174.66, 0.1, 'square', 0.05), 70);
    },
    save() {
      tone(440, 0.06, 'sine', 0.06);
      setTimeout(() => tone(660, 0.08, 'sine', 0.06), 70);
    }
  };
})();
