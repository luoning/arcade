// ==========================================
// Cyber Schulte - 赛博舒尔特方格
// 3x3 ~ 7x7 乱序点阵,数字/字母双模式
// 点错罚时 2 秒,按「尺寸+模式」分别存最佳成绩
// ==========================================
(() => {
  'use strict';

  const PENALTY_MS = 2000;                          // 每次点错罚时
  const FLASH_THRESHOLDS = { 5: 15000, 6: 35000, 7: 50000 }; // 闪电序列成就分档

  const boardEl = document.getElementById('board');
  const sizeSeg = document.getElementById('sizeSeg');
  const modeSeg = document.getElementById('modeSeg');
  const startBtn = document.getElementById('startBtn');
  const resetBtn = document.getElementById('resetBtn');
  const startOverlay = document.getElementById('startOverlay');
  const resultOverlay = document.getElementById('resultOverlay');
  const againBtn = document.getElementById('againBtn');
  const nextEl = document.getElementById('nextValue');
  const timeEl = document.getElementById('timeValue');
  const missEl = document.getElementById('missValue');
  const doneEl = document.getElementById('doneValue');
  const bestEl = document.getElementById('bestValue');
  const rawEl = document.getElementById('rawValue');
  const penaltyEl = document.getElementById('penaltyValue');
  const finalEl = document.getElementById('finalValue');
  const recordEl = document.getElementById('recordText');

  const sizeButtons = Array.from(sizeSeg.querySelectorAll('button'));
  const modeButtons = Array.from(modeSeg.querySelectorAll('button'));
  const letterBtn = modeButtons.find((b) => b.dataset.mode === 'letter');
  const numBtn = modeButtons.find((b) => b.dataset.mode === 'num');

  let size = 5;
  let mode = 'num';
  let items = [];
  let currentIndex = 0;
  let errors = 0;
  let running = false;
  let finished = false;
  let startAt = 0;
  let rafId = null;

  // ---------- Web Audio 合成音效 ----------
  let audioCtx = null;

  function ensureAudio() {
    if (!audioCtx) {
      try {
        audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      } catch (e) {
        /* 无声环境直接忽略 */
      }
    }
    if (audioCtx && audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
  }

  function tone(freq, dur, type, gain) {
    if (!audioCtx) return;
    try {
      const osc = audioCtx.createOscillator();
      const g = audioCtx.createGain();
      osc.type = type;
      osc.frequency.value = freq;
      osc.connect(g);
      g.connect(audioCtx.destination);
      const t = audioCtx.currentTime;
      g.gain.setValueAtTime(gain, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.start(t);
      osc.stop(t + dur);
    } catch (e) {
      /* ignore */
    }
  }

  const sfx = {
    correct() { tone(920, 0.07, 'sine', 0.06); },
    wrong() { tone(150, 0.16, 'square', 0.05); },
    win() {
      tone(523.25, 0.12, 'sine', 0.08);
      setTimeout(() => tone(659.25, 0.12, 'sine', 0.08), 110);
      setTimeout(() => tone(783.99, 0.22, 'sine', 0.08), 220);
    }
  };

  // ---------- 成绩存档 ----------
  function bestKey() {
    return 'schulte.best.' + size + '.' + mode;
  }

  function loadBest() {
    try {
      const v = parseInt(localStorage.getItem(bestKey()), 10);
      return v > 0 ? v : 0;
    } catch (e) {
      return 0;
    }
  }

  function saveBest(ms) {
    try {
      localStorage.setItem(bestKey(), String(ms));
    } catch (e) {
      /* 隐私模式下静默失败 */
    }
  }

  // ---------- 网格生成 ----------
  function displayValue(i, sz, md) {
    return md === 'letter' ? String.fromCharCode(65 + i) : String(i + 1);
  }

  function buildItems(sz, md) {
    const n = sz * sz;
    const arr = [];
    for (let i = 0; i < n; i++) {
      arr.push(displayValue(i, sz, md));
    }
    // Fisher-Yates 洗牌
    for (let i = n - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function renderBoard() {
    boardEl.dataset.size = size;
    boardEl.style.gridTemplateColumns = 'repeat(' + size + ', 1fr)';
    boardEl.style.gridTemplateRows = 'repeat(' + size + ', 1fr)';
    boardEl.innerHTML = '';
    items.forEach((value, index) => {
      const cell = document.createElement('button');
      cell.type = 'button';
      cell.className = 'cell';
      cell.textContent = value;
      cell.addEventListener('click', () => onCellClick(index, cell));
      boardEl.appendChild(cell);
    });
  }

  // ---------- 计时 ----------
  function formatTime(ms) {
    const total = Math.max(0, ms);
    const m = Math.floor(total / 60000);
    const s = Math.floor(total / 1000) % 60;
    const cs = Math.floor((total % 1000) / 10);
    const pad = (v) => String(v).padStart(2, '0');
    return pad(m) + ':' + pad(s) + '.' + pad(cs);
  }

  function tick() {
    if (!running || finished) return;
    timeEl.textContent = formatTime(performance.now() - startAt);
    rafId = requestAnimationFrame(tick);
  }

  // ---------- 点击判定 ----------
  function onCellClick(index, cell) {
    if (finished) return;
    ensureAudio();

    const expected = displayValue(currentIndex, size, mode);
    if (items[index] === expected) {
      // 第一个正确格子启动计时
      if (!running) {
        running = true;
        startAt = performance.now();
        tick();
      }
      cell.classList.add('done');
      cell.disabled = true;
      currentIndex++;
      doneEl.textContent = currentIndex + ' / ' + items.length;
      nextEl.textContent = currentIndex < items.length ? displayValue(currentIndex, size, mode) : '✓';
      sfx.correct();
      if (currentIndex === items.length) {
        finishGame();
      }
    } else {
      errors++;
      missEl.textContent = errors;
      cell.classList.remove('wrong');
      void cell.offsetWidth; // 重新触发抖动动画
      cell.classList.add('wrong');
      sfx.wrong();
      setTimeout(() => cell.classList.remove('wrong'), 450);
    }
  }

  function finishGame() {
    finished = true;
    running = false;
    cancelAnimationFrame(rafId);

    const raw = performance.now() - startAt;
    const penalty = errors * PENALTY_MS;
    const final = raw + penalty;
    const prev = loadBest();
    const isRecord = prev === 0 || final < prev;
    if (isRecord) {
      saveBest(final);
    }

    rawEl.textContent = formatTime(raw);
    penaltyEl.textContent = formatTime(penalty);
    finalEl.textContent = formatTime(final);
    recordEl.textContent = isRecord ? '★ 新纪录!' : '最佳 ' + formatTime(prev);
    recordEl.classList.toggle('is-record', isRecord);
    resultOverlay.classList.remove('hidden');
    updateBestChip();
    sfx.win();

    postAchievement('schulte_first');
    if (mode === 'num' && FLASH_THRESHOLDS[size] && final <= FLASH_THRESHOLDS[size]) {
      postAchievement('schulte_flash_' + size);
    }
  }

  function postAchievement(achievementId) {
    try {
      if (window.parent && window.parent.postMessage) {
        window.parent.postMessage({
          type: 'UNLOCK_ACHIEVEMENT',
          gameId: 'schulte',
          achievementId: achievementId
        }, '*');
      }
    } catch (e) {
      /* ignore */
    }
  }

  // ---------- 开局 / 控制 ----------
  function updateModeAvailability() {
    const unavailable = size >= 6;
    letterBtn.disabled = unavailable;
    letterBtn.classList.toggle('off', unavailable);
    if (unavailable && mode === 'letter') {
      mode = 'num';
      numBtn.classList.add('active');
      letterBtn.classList.remove('active');
    }
  }

  function newGame(sz, md, showStart) {
    size = sz;
    mode = md;
    items = buildItems(sz, md);
    currentIndex = 0;
    errors = 0;
    running = false;
    finished = false;
    cancelAnimationFrame(rafId);

    timeEl.textContent = '00:00.00';
    nextEl.textContent = displayValue(0, sz, md);
    missEl.textContent = '0';
    doneEl.textContent = '0 / ' + items.length;
    renderBoard();
    updateModeAvailability();
    updateBestChip();
    resultOverlay.classList.add('hidden');
    startOverlay.classList.toggle('hidden', !showStart);
  }

  function updateBestChip() {
    const best = loadBest();
    bestEl.textContent = best ? formatTime(best) : '--:--.--';
  }

  sizeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      ensureAudio();
      const sz = parseInt(btn.dataset.size, 10);
      let md = mode;
      if (md === 'letter' && sz >= 6) {
        md = 'num';
        numBtn.classList.add('active');
        letterBtn.classList.remove('active');
      }
      sizeButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      newGame(sz, md, true);
    });
  });

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.disabled) return;
      ensureAudio();
      modeButtons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      newGame(size, btn.dataset.mode, true);
    });
  });

  startBtn.addEventListener('click', () => {
    ensureAudio();
    startOverlay.classList.add('hidden');
  });

  againBtn.addEventListener('click', () => {
    ensureAudio();
    resultOverlay.classList.add('hidden');
    newGame(size, mode, true);
    startOverlay.classList.add('hidden'); // 再来一局直接开始,无需再点开始
  });

  resetBtn.addEventListener('click', () => {
    ensureAudio();
    newGame(size, mode, false); // 随时重置:新洗牌,清空计时与错误,立即进入棋盘
  });

  // 初始开局
  newGame(5, 'num', true);
})();
