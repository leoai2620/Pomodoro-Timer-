/**
 * PomodoroTimer — Drift-proof countdown state machine.
 * Uses wall-clock polling so it survives tab throttling and system sleep.
 */
class PomodoroTimer extends EventTarget {
  // ── Modes ──────────────────────────────────────────────
  static WORK = 'work';
  static SHORT_BREAK = 'short_break';
  static LONG_BREAK = 'long_break';

  // ── States ─────────────────────────────────────────────
  static IDLE = 'idle';
  static RUNNING = 'running';
  static PAUSED = 'paused';

  // ── Default durations (seconds) ────────────────────────
  static DURATIONS = {
    [PomodoroTimer.WORK]: 25 * 60,
    [PomodoroTimer.SHORT_BREAK]: 5 * 60,
    [PomodoroTimer.LONG_BREAK]: 15 * 60,
  };

  static SESSIONS_BEFORE_LONG_BREAK = 4;

  constructor(config = {}) {
    super();
    this._durations = { ...PomodoroTimer.DURATIONS, ...config.durations };
    this._sessionsBeforeLongBreak =
      config.sessionsBeforeLongBreak ?? PomodoroTimer.SESSIONS_BEFORE_LONG_BREAK;

    this._mode = config.initialMode ?? PomodoroTimer.WORK;
    this._state = PomodoroTimer.IDLE;
    this._totalSeconds = this._durations[this._mode];
    this._remainingSeconds = this._totalSeconds;
    this._startedAt = null;        // Date.now() when last started/resumed
    this._accumulatedMs = 0;        // elapsed ms accumulated before last pause
    this._intervalId = null;
    this._lastTickSecond = -1;
    this._completedSessions = config.initialSessions ?? 0;
  }

  // ── Public getters ─────────────────────────────────────

  get mode() { return this._mode; }
  get state() { return this._state; }
  get remainingSeconds() { return this._remainingSeconds; }
  get totalSeconds() { return this._totalSeconds; }
  get completedSessions() { return this._completedSessions; }
  get isRunning() { return this._state === PomodoroTimer.RUNNING; }
  get isPaused() { return this._state === PomodoroTimer.PAUSED; }
  get isIdle() { return this._state === PomodoroTimer.IDLE; }

  get progress() {
    if (this._totalSeconds === 0) return 1;
    return 1 - this._remainingSeconds / this._totalSeconds;
  }

  // ── Public methods ─────────────────────────────────────

  start() {
    if (this._state === PomodoroTimer.RUNNING) return;

    if (this._state === PomodoroTimer.PAUSED) {
      // Resume from pause
      this._startedAt = Date.now();
    } else {
      // Fresh start
      this._totalSeconds = this._durations[this._mode];
      this._remainingSeconds = this._totalSeconds;
      this._startedAt = Date.now();
      this._accumulatedMs = 0;
    }

    this._state = PomodoroTimer.RUNNING;
    this._lastTickSecond = -1;
    this._startPolling();
    this._emit('statechange', { state: this._state });
    this._emit('tick', this._tickPayload());
  }

  pause() {
    if (this._state !== PomodoroTimer.RUNNING) return;
    this._stopPolling();
    this._accumulatedMs += Date.now() - this._startedAt;
    this._state = PomodoroTimer.PAUSED;
    this._emit('statechange', { state: this._state });
  }

  reset() {
    this._stopPolling();
    this._state = PomodoroTimer.IDLE;
    this._totalSeconds = this._durations[this._mode];
    this._remainingSeconds = this._totalSeconds;
    this._startedAt = null;
    this._accumulatedMs = 0;
    this._lastTickSecond = -1;
    this._emit('statechange', { state: this._state });
    this._emit('tick', this._tickPayload());
  }

  skip() {
    this._stopPolling();
    this._remainingSeconds = 0;
    this._handleComplete();
  }

  setMode(mode) {
    if (!(mode in this._durations)) return;
    this._stopPolling();
    this._mode = mode;
    this._state = PomodoroTimer.IDLE;
    this._totalSeconds = this._durations[this._mode];
    this._remainingSeconds = this._totalSeconds;
    this._startedAt = null;
    this._accumulatedMs = 0;
    this._lastTickSecond = -1;
    this._emit('modechange', { mode: this._mode });
    this._emit('statechange', { state: this._state });
    this._emit('tick', this._tickPayload());
  }

  setCompletedSessions(count) {
    this._completedSessions = count;
    this._emit('sessionupdate', { completedSessions: this._completedSessions });
  }

  // ── Internal ───────────────────────────────────────────

  _startPolling() {
    if (this._intervalId) return;
    // Poll at 250ms to catch the second boundary quickly even under throttle
    this._intervalId = setInterval(() => this._poll(), 250);
  }

  _stopPolling() {
    if (this._intervalId) {
      clearInterval(this._intervalId);
      this._intervalId = null;
    }
  }

  _poll() {
    const now = Date.now();
    const totalElapsedMs = this._accumulatedMs + (now - this._startedAt);
    const totalElapsedSec = Math.floor(totalElapsedMs / 1000);
    const newRemaining = Math.max(0, this._totalSeconds - totalElapsedSec);

    if (newRemaining !== this._remainingSeconds || totalElapsedSec !== this._lastTickSecond) {
      this._remainingSeconds = newRemaining;
      this._lastTickSecond = totalElapsedSec;
      this._emit('tick', this._tickPayload());
    }

    if (this._remainingSeconds <= 0) {
      this._stopPolling();
      this._handleComplete();
    }
  }

  _handleComplete() {
    this._state = PomodoroTimer.IDLE;
    this._remainingSeconds = 0;
    this._startedAt = null;
    this._accumulatedMs = 0;

    this._emit('complete', { mode: this._mode });
    this._emit('tick', this._tickPayload());

    // Auto-switch to appropriate next mode
    if (this._mode === PomodoroTimer.WORK) {
      this._completedSessions++;
      this._emit('sessionupdate', { completedSessions: this._completedSessions });

      if (this._completedSessions % this._sessionsBeforeLongBreak === 0) {
        this.setMode(PomodoroTimer.LONG_BREAK);
      } else {
        this.setMode(PomodoroTimer.SHORT_BREAK);
      }
      // Auto-start break
      this.start();
    } else {
      // Break finished — switch to work, but DON'T auto-start
      this.setMode(PomodoroTimer.WORK);
    }
  }

  _tickPayload() {
    return {
      remainingSeconds: this._remainingSeconds,
      totalSeconds: this._totalSeconds,
      mode: this._mode,
      state: this._state,
      progress: this.progress,
    };
  }

  _emit(name, detail) {
    this.dispatchEvent(new CustomEvent(name, { detail }));
  }
}

// Export for Node.js module resolution if needed; also works as global in renderer
if (typeof module !== 'undefined' && module.exports) {
  module.exports = PomodoroTimer;
}
