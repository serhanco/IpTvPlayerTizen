/* ==========================================================================
   js/dpad.js - 16:9 Spatial D-Pad Navigation Engine for Tizen TV Remote
   Handles ArrowUp/Down/Left/Right, Enter, Back (10009), Exit (10182),
   ChannelUp/Down, MediaPlayPause, Info, and Color keys.
   ========================================================================== */
(function (global) {
  'use strict';

  var KEY = {
    LEFT: 37,
    UP: 38,
    RIGHT: 39,
    DOWN: 40,
    ENTER: 13,
    ESC: 27,
    BACKSPACE: 8,
    BACK_TIZEN: 10009,
    EXIT_TIZEN: 10182,
    CHANNEL_UP: 427,
    CHANNEL_DOWN: 428,
    MEDIA_PLAY_PAUSE: 10252,
    MEDIA_PLAY: 415,
    MEDIA_PAUSE: 19,
    MEDIA_STOP: 413,
    INFO: 457,
    COLOR_RED: 403,
    COLOR_GREEN: 404,
    COLOR_YELLOW: 405,
    COLOR_BLUE: 406
  };

  function DPadController(options) {
    this.opts = options || {};
    this.scopeSelector = this.opts.scopeSelector || null;
    this.focusClass = this.opts.focusClass || 'is-focused';
    this.currentEl = null;
    this.enabled = true;
    this._boundKeyDown = this._onKeyDown.bind(this);
    this._boundClick = this._onClick.bind(this);
  }

  DPadController.prototype.init = function () {
    document.addEventListener('keydown', this._boundKeyDown, true);
    document.addEventListener('click', this._boundClick, true);
  };

  DPadController.prototype.destroy = function () {
    document.removeEventListener('keydown', this._boundKeyDown, true);
    document.removeEventListener('click', this._boundClick, true);
  };

  DPadController.prototype.setScope = function (selector) {
    this.scopeSelector = selector || null;
  };

  DPadController.prototype.isVisible = function (el) {
    if (!el || !el.isConnected) return false;
    if (el.disabled || el.getAttribute('aria-hidden') === 'true') return false;
    var style = window.getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') {
      return false;
    }
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  };

  DPadController.prototype.getCandidates = function () {
    var root = document;
    if (this.scopeSelector) {
      var scoped = document.querySelector(this.scopeSelector);
      if (scoped && this.isVisible(scoped)) {
        root = scoped;
      }
    }
    var nodes = root.querySelectorAll('.focusable');
    var list = [];
    for (var i = 0; i < nodes.length; i++) {
      if (this.isVisible(nodes[i])) {
        list.push(nodes[i]);
      }
    }
    return list;
  };

  DPadController.prototype.focus = function (el, skipScroll) {
    if (!el || !this.isVisible(el)) return false;
    if (this.currentEl && this.currentEl !== el) {
      this.currentEl.classList.remove(this.focusClass);
    }
    this.currentEl = el;
    el.classList.add(this.focusClass);
    if (typeof el.focus === 'function') {
      try {
        el.focus({ preventScroll: true });
      } catch (_e) {
        el.focus();
      }
    }
    if (!skipScroll && typeof el.scrollIntoView === 'function') {
      try {
        el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'auto' });
      } catch (_e2) {
        el.scrollIntoView(false);
      }
    }
    if (typeof this.opts.onFocusChange === 'function') {
      this.opts.onFocusChange(el);
    }
    return true;
  };

  DPadController.prototype.focusFirst = function (containerSelector) {
    var root = containerSelector ? document.querySelector(containerSelector) : document;
    if (!root) return false;
    var nodes = root.querySelectorAll('.focusable');
    for (var i = 0; i < nodes.length; i++) {
      if (this.isVisible(nodes[i])) {
        return this.focus(nodes[i]);
      }
    }
    return false;
  };

  DPadController.prototype.findNext = function (dir) {
    var candidates = this.getCandidates();
    if (!candidates.length) return null;

    if (!this.currentEl || !this.isVisible(this.currentEl) || candidates.indexOf(this.currentEl) === -1) {
      return candidates[0];
    }

    var curRect = this.currentEl.getBoundingClientRect();
    var curCx = curRect.left + curRect.width / 2;
    var curCy = curRect.top + curRect.height / 2;

    var best = null;
    var bestScore = Infinity;

    for (var i = 0; i < candidates.length; i++) {
      var el = candidates[i];
      if (el === this.currentEl) continue;

      var r = el.getBoundingClientRect();
      var cx = r.left + r.width / 2;
      var cy = r.top + r.height / 2;
      var dx = cx - curCx;
      var dy = cy - curCy;

      var inDirection = false;
      var primary = 0;
      var secondary = 0;

      if (dir === 'left') {
        inDirection = dx < -4 && r.right <= curRect.left + curRect.width * 0.6;
        primary = -dx;
        secondary = Math.abs(dy);
      } else if (dir === 'right') {
        inDirection = dx > 4 && r.left >= curRect.right - curRect.width * 0.6;
        primary = dx;
        secondary = Math.abs(dy);
      } else if (dir === 'up') {
        inDirection = dy < -4 && r.bottom <= curRect.top + curRect.height * 0.6;
        primary = -dy;
        secondary = Math.abs(dx);
      } else if (dir === 'down') {
        inDirection = dy > 4 && r.top >= curRect.bottom - curRect.height * 0.6;
        primary = dy;
        secondary = Math.abs(dx);
      }

      if (!inDirection) continue;

      // Strongly prefer aligned items along the movement axis
      var score = primary + secondary * 2.4;
      if (score < bestScore) {
        bestScore = score;
        best = el;
      }
    }

    return best;
  };

  DPadController.prototype.move = function (dir) {
    if (typeof this.opts.onBeforeMove === 'function') {
      var handled = this.opts.onBeforeMove(dir, this.currentEl);
      if (handled === true) return true;
    }
    var next = this.findNext(dir);
    if (next) {
      return this.focus(next);
    }
    return false;
  };

  DPadController.prototype._onClick = function (e) {
    var target = e.target && e.target.closest ? e.target.closest('.focusable') : null;
    if (target && this.isVisible(target)) {
      this.focus(target, true);
    }
  };

  DPadController.prototype._onKeyDown = function (e) {
    if (!this.enabled) return;

    var code = e.keyCode || e.which;
    var active = document.activeElement;
    var isInput = active && (active.tagName === 'INPUT' || active.tagName === 'TEXTAREA');

    // Allow custom global interceptors (e.g. fullscreen player OSD)
    if (typeof this.opts.onKeyDown === 'function') {
      if (this.opts.onKeyDown(code, e) === true) {
        return;
      }
    }

    if (code === KEY.LEFT || code === KEY.RIGHT || code === KEY.UP || code === KEY.DOWN) {
      if (isInput && (code === KEY.LEFT || code === KEY.RIGHT)) {
        return; // Let user edit text cursor inside input
      }
      e.preventDefault();
      var dir = code === KEY.LEFT ? 'left' : code === KEY.RIGHT ? 'right' : code === KEY.UP ? 'up' : 'down';
      this.move(dir);
      return;
    }

    if (code === KEY.ENTER) {
      if (isInput) return;
      if (this.currentEl && this.isVisible(this.currentEl)) {
        e.preventDefault();
        this.currentEl.click();
      }
      return;
    }

    if (code === KEY.BACK_TIZEN || code === KEY.ESC || (code === KEY.BACKSPACE && !isInput)) {
      e.preventDefault();
      if (isInput && active.blur) active.blur();
      if (typeof this.opts.onBack === 'function') {
        this.opts.onBack();
      }
      return;
    }

    if (code === KEY.EXIT_TIZEN) {
      e.preventDefault();
      if (typeof this.opts.onExit === 'function') {
        this.opts.onExit();
      }
      return;
    }

    if (code === KEY.CHANNEL_UP || code === KEY.CHANNEL_DOWN) {
      e.preventDefault();
      if (typeof this.opts.onChannelStep === 'function') {
        this.opts.onChannelStep(code === KEY.CHANNEL_UP ? 1 : -1);
      }
      return;
    }

    if (
      code === KEY.MEDIA_PLAY_PAUSE ||
      code === KEY.MEDIA_PLAY ||
      code === KEY.MEDIA_PAUSE ||
      code === KEY.MEDIA_STOP
    ) {
      e.preventDefault();
      if (typeof this.opts.onMediaKey === 'function') {
        this.opts.onMediaKey(code);
      }
      return;
    }

    if (code === KEY.INFO) {
      e.preventDefault();
      if (typeof this.opts.onInfo === 'function') {
        this.opts.onInfo();
      }
      return;
    }

    if (
      code === KEY.COLOR_RED ||
      code === KEY.COLOR_GREEN ||
      code === KEY.COLOR_YELLOW ||
      code === KEY.COLOR_BLUE
    ) {
      e.preventDefault();
      if (typeof this.opts.onColorKey === 'function') {
        var color = code === KEY.COLOR_RED ? 'red' : code === KEY.COLOR_GREEN ? 'green' : code === KEY.COLOR_YELLOW ? 'yellow' : 'blue';
        this.opts.onColorKey(color);
      }
    }
  };

  DPadController.KEY = KEY;

  global.DPadController = DPadController;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = DPadController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
