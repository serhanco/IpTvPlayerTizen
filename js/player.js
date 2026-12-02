/* ==========================================================================
   js/player.js - Unified Tizen AVPlay & HTML5 Video Player Controller
   Integrated with NetworkGuard session management & experimental settings
   ========================================================================== */
(function (global) {
  'use strict';

  function AppPlayerController(options) {
    this.opts = options || {};
    this.overlayEl = null;
    this.videoEl = null;
    this.avplayEl = null;
    this.osdEl = null;
    this.statusEl = null;
    this.currentItem = null;
    this.sessionId = null;
    this.engine = 'html5';
    this.isPlaying = false;
    this.isPaused = false;
    this.osdTimer = null;
    this.experimental = {
      pictureMode: 'standard',
      brightness: 100,
      contrast: 100,
      decoder: 'auto'
    };
  }

  AppPlayerController.prototype.init = function (refs) {
    this.overlayEl = refs.overlayEl;
    this.videoEl = refs.videoEl;
    this.avplayEl = refs.avplayEl;
    this.osdEl = refs.osdEl;
    this.statusEl = refs.statusEl;
    this.previewVideoEl = refs.previewVideoEl || null;
    this.previewPlaceholderEl = refs.previewPlaceholderEl || null;
    if (typeof refs.onEnded === 'function') {
      this.opts.onEnded = refs.onEnded;
    }

    function msg(key, fallback) {
      return global.AppI18n ? global.AppI18n.t(key) : fallback;
    }

    var self = this;
    if (this.videoEl) {
      this.videoEl.addEventListener('playing', function () {
        self.isPlaying = true;
        self.isPaused = false;
        self._setStatus(msg('player.playing', 'Playing'));
        if (global.NetworkGuard && self.sessionId) {
          global.NetworkGuard.markPlaying(self.sessionId);
        }
      });
      this.videoEl.addEventListener('waiting', function () {
        self._setStatus(msg('player.loading', 'Loading stream...'));
      });
      this.videoEl.addEventListener('pause', function () {
        self.isPaused = true;
        self._setStatus(msg('player.paused', 'Paused'));
      });
      this.videoEl.addEventListener('error', function () {
        self._setStatus(msg('banner.networkOffline', 'Stream error'));
        if (global.NetworkGuard && self.sessionId) {
          global.NetworkGuard.markStreamError(self.sessionId, 'html5-video-error');
        }
      });
      this.videoEl.addEventListener('ended', function () {
        if (typeof self.opts.onEnded === 'function') {
          self.opts.onEnded(self.currentItem);
        }
      });
    }

    if (global.AppStorage) {
      this.applyExperimental(global.AppStorage.getExperimentalSettings());
    }
  };

  AppPlayerController.prototype.hasAvPlay = function () {
    return typeof global.webapis !== 'undefined' && global.webapis && global.webapis.avplay;
  };

  AppPlayerController.prototype.resolveEngine = function () {
    var dec = (this.experimental && this.experimental.decoder) || 'auto';
    if (dec === 'html5') return 'html5';
    if (dec === 'avplay') return this.hasAvPlay() ? 'avplay' : 'html5';
    return this.hasAvPlay() ? 'avplay' : 'html5';
  };

  AppPlayerController.prototype.applyExperimental = function (settings) {
    if (!settings) return;
    this.experimental = Object.assign({}, this.experimental, settings);
    if (!this.videoEl) return;

    var b = (this.experimental.brightness || 100) / 100;
    var c = (this.experimental.contrast || 100) / 100;
    var sat = 1;
    var sepia = 0;
    if (this.experimental.pictureMode === 'vivid') {
      sat = 1.25;
      c *= 1.08;
    } else if (this.experimental.pictureMode === 'cinema') {
      sat = 0.92;
      sepia = 0.08;
    } else if (this.experimental.pictureMode === 'sports') {
      sat = 1.18;
      c *= 1.05;
    }
    this.videoEl.style.filter =
      'brightness(' + b.toFixed(2) + ') contrast(' + c.toFixed(2) + ') saturate(' + sat.toFixed(2) + ') sepia(' + sepia.toFixed(2) + ')';
  };

  AppPlayerController.prototype._setStatus = function (text) {
    if (this.statusEl) {
      this.statusEl.textContent = text;
    }
    if (typeof this.opts.onStatusChange === 'function') {
      this.opts.onStatusChange(text);
    }
  };

  AppPlayerController.prototype.showOsd = function (autoHide) {
    if (!this.osdEl) return;
    this.osdEl.classList.remove('is-hidden');
    if (this.osdTimer) {
      clearTimeout(this.osdTimer);
      this.osdTimer = null;
    }
    if (autoHide !== false) {
      var self = this;
      this.osdTimer = setTimeout(function () {
        if (self.osdEl) self.osdEl.classList.add('is-hidden');
      }, 4500);
    }
  };

  AppPlayerController.prototype.toggleOsd = function () {
    if (!this.osdEl) return;
    if (this.osdEl.classList.contains('is-hidden')) {
      this.showOsd(true);
    } else {
      if (this.osdTimer) {
        clearTimeout(this.osdTimer);
        this.osdTimer = null;
      }
      this.osdEl.classList.add('is-hidden');
    }
  };

  AppPlayerController.prototype.playPreview = function (item) {
    if (!item || !item.url || !this.previewVideoEl) return;
    if (this.previewPlaceholderEl) this.previewPlaceholderEl.classList.add('hidden');
    this.previewVideoEl.classList.remove('hidden');
    this.previewVideoEl.muted = false;
    this.previewVideoEl.src = item.url;
    var vid = this.previewVideoEl;
    try {
      var p = vid.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {
          // Browser autoplay policy fallback: retry muted
          vid.muted = true;
          vid.play().catch(function () {});
        });
      }
    } catch (_e) {}
  };

  AppPlayerController.prototype.stopPreview = function () {
    if (!this.previewVideoEl) return;
    try { this.previewVideoEl.pause(); } catch (_e) {}
    this.previewVideoEl.removeAttribute('src');
    this.previewVideoEl.load();
    this.previewVideoEl.classList.add('hidden');
    if (this.previewPlaceholderEl) this.previewPlaceholderEl.classList.remove('hidden');
  };

  AppPlayerController.prototype.play = function (item) {
    if (!item || !item.url) return;
    this.stopPreview();
    this.stop(true);

    this.currentItem = item;
    this.engine = this.resolveEngine();
    this.isPaused = false;
    this.isPlaying = false;

    if (global.NetworkGuard) {
      this.sessionId = global.NetworkGuard.startSession();
    }

    if (this.overlayEl) {
      this.overlayEl.classList.remove('hidden');
      this.overlayEl.setAttribute('aria-hidden', 'false');
    }
    this.showOsd(true);
    this._setStatus(global.AppI18n ? global.AppI18n.t('player.loading') : 'Loading stream...');

    if (this.engine === 'avplay') {
      this._playAvPlay(item.url);
    } else {
      this._playHtml5(item.url);
    }
  };

  AppPlayerController.prototype._playHtml5 = function (url) {
    if (!this.videoEl) return;
    if (this.avplayEl) this.avplayEl.classList.add('hidden');
    this.videoEl.classList.remove('hidden');
    this.videoEl.src = url;
    try {
      var p = this.videoEl.play();
      if (p && typeof p.catch === 'function') {
        var self = this;
        p.catch(function () {
          self._setStatus('Oynatma başlatılamadı');
        });
      }
    } catch (_e) {
      this._setStatus('Oynatma başlatılamadı');
    }
  };

  AppPlayerController.prototype._playAvPlay = function (url) {
    var avplay = global.webapis.avplay;
    var self = this;
    if (this.videoEl) this.videoEl.classList.add('hidden');
    if (this.avplayEl) this.avplayEl.classList.remove('hidden');

    try {
      try { avplay.stop(); } catch (_e1) {}
      try { avplay.close(); } catch (_e2) {}
      avplay.open(url);
      avplay.setDisplayRect(0, 0, 1920, 1080);
      avplay.setListener({
        onbufferingstart: function () {
          self._setStatus(global.AppI18n ? global.AppI18n.t('player.loading') : 'Loading stream...');
        },
        onbufferingcomplete: function () {
          self.isPlaying = true;
          self._setStatus((global.AppI18n ? global.AppI18n.t('player.playing') : 'Playing') + ' (AVPlay)');
          if (global.NetworkGuard && self.sessionId) {
            global.NetworkGuard.markPlaying(self.sessionId);
          }
        },
        onerror: function (errType) {
          self._setStatus('AVPlay: ' + errType);
          if (global.NetworkGuard && self.sessionId) {
            global.NetworkGuard.markStreamError(self.sessionId, String(errType || 'avplay-error'));
          }
        },
        onstreamcompleted: function () {
          self._setStatus(global.AppI18n ? global.AppI18n.t('common.ready') : 'Ready');
          if (typeof self.opts.onEnded === 'function') {
            self.opts.onEnded(self.currentItem);
          }
        },
        onplaycompletion: function () {
          self._setStatus(global.AppI18n ? global.AppI18n.t('common.ready') : 'Ready');
          if (typeof self.opts.onEnded === 'function') {
            self.opts.onEnded(self.currentItem);
          }
        }
      });
      avplay.prepareAsync(
        function () {
          avplay.play();
          self.isPlaying = true;
          self._setStatus((global.AppI18n ? global.AppI18n.t('player.playing') : 'Playing') + ' (AVPlay)');
          if (global.NetworkGuard && self.sessionId) {
            global.NetworkGuard.markPlaying(self.sessionId);
          }
        },
        function () {
          // Fallback to HTML5 if AVPlay prepare fails
          self.engine = 'html5';
          self._playHtml5(url);
        }
      );
    } catch (_e) {
      self.engine = 'html5';
      self._playHtml5(url);
    }
  };

  AppPlayerController.prototype.togglePlayPause = function () {
    this.showOsd(true);
    if (this.engine === 'avplay' && this.hasAvPlay()) {
      try {
        var avplay = global.webapis.avplay;
        if (this.isPaused) {
          avplay.play();
          this.isPaused = false;
          this._setStatus('Oynatılıyor (AVPlay)');
        } else {
          avplay.pause();
          this.isPaused = true;
          this._setStatus('Duraklatıldı');
        }
      } catch (_e) {}
      return;
    }

    if (this.videoEl) {
      if (this.videoEl.paused) {
        this.videoEl.play().catch(function () {});
      } else {
        this.videoEl.pause();
      }
    }
  };

  AppPlayerController.prototype.reconnectCurrent = function () {
    if (this.currentItem && this.isOpen()) {
      this.play(this.currentItem);
    }
  };

  AppPlayerController.prototype.isOpen = function () {
    return !!(this.overlayEl && !this.overlayEl.classList.contains('hidden'));
  };

  AppPlayerController.prototype.stop = function (keepOverlay) {
    if (this.osdTimer) {
      clearTimeout(this.osdTimer);
      this.osdTimer = null;
    }

    if (global.NetworkGuard && this.sessionId) {
      global.NetworkGuard.endSession(this.sessionId);
      this.sessionId = null;
    }

    if (this.hasAvPlay()) {
      try { global.webapis.avplay.stop(); } catch (_e1) {}
      try { global.webapis.avplay.close(); } catch (_e2) {}
    }

    if (this.videoEl) {
      try { this.videoEl.pause(); } catch (_e3) {}
      this.videoEl.removeAttribute('src');
      this.videoEl.load();
    }

    this.isPlaying = false;
    this.isPaused = false;

    if (!keepOverlay && this.overlayEl) {
      this.overlayEl.classList.add('hidden');
      this.overlayEl.setAttribute('aria-hidden', 'true');
      this.currentItem = null;
    }
  };

  global.AppPlayer = new AppPlayerController();
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AppPlayerController;
  }
})(typeof window !== 'undefined' ? window : globalThis);
