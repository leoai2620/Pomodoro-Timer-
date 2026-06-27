/**
 * renderer.js — UI controller.
 * Creates a PomodoroTimer, binds its events to the DOM, handles button clicks,
 * sound, and localStorage persistence. Works in browser and Electron.
 */
(function () {
  'use strict';

  // ── DOM refs ───────────────────────────────────────────
  const $ = (sel) => document.querySelector(sel);
  const body = document.body;
  const timerDisplay = $('#timer-display');
  const ringProgress = $('#ring-progress');
  const modeLabel = $('#mode-label');
  const modeIcon = $('#mode-icon');
  const sessionDots = $('#session-dots');
  const btnStartPause = $('#btn-start-pause');
  const btnReset = $('#btn-reset');
  const btnSkip = $('#btn-skip');

  // ── Constants ──────────────────────────────────────────
  const CIRCUMFERENCE = 2 * Math.PI * 120; // r=120 from SVG viewBox
  const TODAY = new Date().toISOString().split('T')[0];
  const STORAGE_KEY = 'pomodoro-session';

  // ── Mode display config ────────────────────────────────
  const MODE_CONFIG = {
    work:        { label: '专注',     icon: '🍅', cssClass: 'mode-work' },
    short_break: { label: '短休息',   icon: '☕', cssClass: 'mode-short_break' },
    long_break:  { label: '长休息',   icon: '🌿', cssClass: 'mode-long_break' },
  };

  // ── Create timer instance ──────────────────────────────
  const timer = new PomodoroTimer();

  // ── Audio context (lazy, must be created after user gesture) ──
  let audioCtx = null;

  function getAudioContext() {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    return audioCtx;
  }

  // ── Play chime via Web Audio API ──────────────────────
  function playChime(type) {
    try {
      const ctx = getAudioContext();
      const notes =
        type === 'work'
          ? [523.25, 659.25, 783.99] // C5, E5, G5
          : [659.25, 783.99];         // E5, G5

      notes.forEach((freq, i) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;

        const startTime = ctx.currentTime + i * 0.18;
        gain.gain.setValueAtTime(0, startTime);
        gain.gain.linearRampToValueAtTime(0.3, startTime + 0.04);
        gain.gain.exponentialRampToValueAtTime(0.001, startTime + 0.45);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(startTime);
        osc.stop(startTime + 0.5);
      });
    } catch (e) {
      // Audio not available
    }
  }

  // ── Show notification ──────────────────────────────────
  function showNotification(title, body) {
    // Try Electron API first
    if (window.pomodoroAPI && window.pomodoroAPI.showNotification) {
      window.pomodoroAPI.showNotification(title, body);
      return;
    }
    // Fall back to browser Notification API
    if ('Notification' in window && Notification.permission === 'granted') {
      new Notification(title, { body, icon: '🍅' });
    } else if ('Notification' in window && Notification.permission !== 'denied') {
      Notification.requestPermission().then(perm => {
        if (perm === 'granted') {
          new Notification(title, { body, icon: '🍅' });
        }
      });
    }
  }

  // ── Session persistence (localStorage) ─────────────────
  function loadSessionData() {
    // Try Electron API first
    if (window.pomodoroAPI && window.pomodoroAPI.getSessionData) {
      return window.pomodoroAPI.getSessionData().catch(() => ({ date: '', completedSessions: 0 }));
    }
    // Fall back to localStorage
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return Promise.resolve(raw ? JSON.parse(raw) : { date: '', completedSessions: 0 });
    } catch (e) {
      return Promise.resolve({ date: '', completedSessions: 0 });
    }
  }

  function saveSessionData(data) {
    // Try Electron API first
    if (window.pomodoroAPI && window.pomodoroAPI.saveSessionData) {
      window.pomodoroAPI.saveSessionData(data);
      return;
    }
    // Fall back to localStorage
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch (e) {
      // Storage not available
    }
  }

  // ── Update session dots ────────────────────────────────
  function updateSessionDots(count) {
    const cycle = count % 4;
    const dots = sessionDots.querySelectorAll('.dot');
    dots.forEach((dot, i) => {
      dot.classList.toggle('filled', i < cycle);
    });
  }

  // ── Format MM:SS ───────────────────────────────────────
  function formatTime(seconds) {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
  }

  // ── Update ring progress ───────────────────────────────
  function updateRing(remaining, total, instant) {
    const progress = total > 0 ? 1 - remaining / total : 1;
    const offset = CIRCUMFERENCE * (1 - progress);

    if (instant) {
      ringProgress.classList.add('no-transition');
    }
    ringProgress.style.strokeDashoffset = offset;

    if (instant) {
      void ringProgress.offsetWidth;
      ringProgress.classList.remove('no-transition');
    }
  }

  // ── Update body CSS classes for mode + state ───────────
  function updateBodyClasses(mode, state) {
    body.className = '';
    const cfg = MODE_CONFIG[mode];
    if (cfg) body.classList.add(cfg.cssClass);
    body.classList.add('state-' + state);
  }

  // ── Timer event: tick ──────────────────────────────────
  timer.addEventListener('tick', (e) => {
    const { remainingSeconds, totalSeconds } = e.detail;
    timerDisplay.textContent = formatTime(remainingSeconds);
    updateRing(remainingSeconds, totalSeconds, false);

    // Update document title with remaining time
    document.title = formatTime(remainingSeconds) + ' - 番茄时钟';
  });

  // ── Timer event: modechange ────────────────────────────
  timer.addEventListener('modechange', (e) => {
    const cfg = MODE_CONFIG[e.detail.mode];
    if (cfg) {
      modeIcon.textContent = cfg.icon;
      modeLabel.textContent = cfg.label;
    }
    updateBodyClasses(e.detail.mode, timer.state);
    updateRing(timer.remainingSeconds, timer.totalSeconds, true);
    timerDisplay.textContent = formatTime(timer.remainingSeconds);
    document.title = formatTime(timer.remainingSeconds) + ' - 番茄时钟';
  });

  // ── Timer event: statechange ───────────────────────────
  timer.addEventListener('statechange', (e) => {
    updateBodyClasses(timer.mode, e.detail.state);
    if (e.detail.state === 'idle') {
      document.title = '番茄时钟 - Pomodoro Timer';
    }
  });

  // ── Timer event: complete ──────────────────────────────
  timer.addEventListener('complete', (e) => {
    if (e.detail.mode === 'work') {
      playChime('work');
      showNotification('🍅 番茄钟完成！', '该休息一下了，起来活动活动吧~');
    } else {
      playChime('break');
      showNotification('⏰ 休息结束！', '准备好重新专注了吗？');
    }
  });

  // ── Timer event: sessionupdate ─────────────────────────
  timer.addEventListener('sessionupdate', (e) => {
    updateSessionDots(e.detail.completedSessions);
    saveSessionData({
      date: TODAY,
      completedSessions: e.detail.completedSessions,
    });
  });

  // ── Button handlers ────────────────────────────────────
  btnStartPause.addEventListener('click', () => {
    if (timer.isRunning) {
      timer.pause();
    } else {
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      timer.start();
    }
  });

  btnReset.addEventListener('click', () => {
    timer.reset();
  });

  btnSkip.addEventListener('click', () => {
    timer.skip();
  });

  // ── Keyboard shortcuts ─────────────────────────────────
  document.addEventListener('keydown', (e) => {
    if (e.code === 'Space') {
      e.preventDefault();
      if (timer.isRunning) {
        timer.pause();
      } else {
        if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
        timer.start();
      }
    }
    if (e.code === 'KeyR' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      timer.reset();
    }
    if (e.code === 'KeyS' && !e.ctrlKey && !e.metaKey) {
      e.preventDefault();
      timer.skip();
    }
  });

  // ── Initialize ─────────────────────────────────────────
  async function init() {
    // Request notification permission early
    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    // Load session data
    try {
      const data = await loadSessionData();
      if (data.date === TODAY) {
        timer.setCompletedSessions(data.completedSessions);
      } else {
        timer.setCompletedSessions(0);
        saveSessionData({ date: TODAY, completedSessions: 0 });
      }
    } catch (e) {
      // Ignore — start fresh
    }

    // Set initial display
    const cfg = MODE_CONFIG[timer.mode];
    modeIcon.textContent = cfg.icon;
    modeLabel.textContent = cfg.label;
    timerDisplay.textContent = formatTime(timer.remainingSeconds);
    updateRing(timer.remainingSeconds, timer.totalSeconds, true);
    updateSessionDots(timer.completedSessions);
    updateBodyClasses(timer.mode, timer.state);
    document.title = '番茄时钟 - Pomodoro Timer';
  }

  init();
})();
