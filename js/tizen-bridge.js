(function (root) {
  'use strict';

  var APP_VERSION = '1.0.0';

  var KEY_CODES = {
    LEFT: 37,
    UP: 38,
    RIGHT: 39,
    DOWN: 40,
    ENTER: 13,
    BACK: 10009,
    EXIT: 10182,
    PLAY: 415,
    PAUSE: 19,
    STOP: 413,
    PLAY_PAUSE: 10252,
    REWIND: 412,
    FAST_FORWARD: 417,
    CHANNEL_UP: 427,
    CHANNEL_DOWN: 428,
    INFO: 457,
    SEARCH: 10225,
    RED: 403,
    GREEN: 404,
    YELLOW: 405,
    BLUE: 406
  };

  var REMOTE_KEYS = [
    'ColorF0Red',
    'ColorF1Green',
    'ColorF2Yellow',
    'ColorF3Blue',
    'MediaPlayPause',
    'MediaPlay',
    'MediaPause',
    'MediaStop',
    'MediaRewind',
    'MediaFastForward',
    'ChannelUp',
    'ChannelDown',
    'Info',
    'Search'
  ];

  function isTizen() {
    return typeof tizen !== 'undefined';
  }

  function hasWebapis() {
    return typeof webapis !== 'undefined';
  }

  function parseVersionString(raw) {
    if (!raw || typeof raw !== 'string') {
      return { major: 0, minor: 0, raw: '', isLegacy: false };
    }
    var match = raw.match(/(\d+)\.(\d+)/);
    if (!match) {
      return { major: 0, minor: 0, raw: raw, isLegacy: false };
    }
    var major = parseInt(match[1], 10) || 0;
    var minor = parseInt(match[2], 10) || 0;
    return {
      major: major,
      minor: minor,
      raw: raw,
      isLegacy: major > 0 && major < 5
    };
  }

  function getTizenVersion() {
    try {
      if (isTizen() && tizen.systeminfo && typeof tizen.systeminfo.getCapability === 'function') {
        var cap = tizen.systeminfo.getCapability('http://tizen.org/feature/platform.version');
        if (cap) {
          return parseVersionString(String(cap));
        }
      }
    } catch (e) {
      // Fallback to User-Agent
    }

    try {
      if (typeof navigator !== 'undefined' && navigator.userAgent) {
        var uaMatch = navigator.userAgent.match(/Tizen\s+(\d+\.\d+(?:\.\d+)?)/i);
        if (uaMatch) {
          return parseVersionString(uaMatch[1]);
        }
      }
    } catch (e2) {
      // Ignore
    }

    return { major: 0, minor: 0, raw: 'browser', isLegacy: false };
  }

  function registerKeys(keys) {
    var list = Array.isArray(keys) && keys.length ? keys : REMOTE_KEYS;
    if (!isTizen() || !tizen.tvinputdevice) {
      return { ok: false, registered: [] };
    }

    var registered = [];
    try {
      if (typeof tizen.tvinputdevice.registerKeyBatch === 'function') {
        tizen.tvinputdevice.registerKeyBatch(
          list,
          function () {},
          function () {
            // Fallback to single-key registration if batch fails
            for (var i = 0; i < list.length; i++) {
              try {
                tizen.tvinputdevice.registerKey(list[i]);
              } catch (err) {
                // Ignore unsupported key
              }
            }
          }
        );
        return { ok: true, registered: list.slice() };
      }
    } catch (e) {
      // Fallback to single-key loop for Tizen 2.4
    }

    for (var j = 0; j < list.length; j++) {
      try {
        tizen.tvinputdevice.registerKey(list[j]);
        registered.push(list[j]);
      } catch (err2) {
        // Ignore unsupported key
      }
    }
    return { ok: registered.length > 0, registered: registered };
  }

  function unregisterKeys(keys) {
    var list = Array.isArray(keys) && keys.length ? keys : REMOTE_KEYS;
    if (!isTizen() || !tizen.tvinputdevice) {
      return false;
    }

    try {
      if (typeof tizen.tvinputdevice.unregisterKeyBatch === 'function') {
        tizen.tvinputdevice.unregisterKeyBatch(list, function () {}, function () {});
        return true;
      }
    } catch (e) {
      // Fallback
    }

    for (var i = 0; i < list.length; i++) {
      try {
        tizen.tvinputdevice.unregisterKey(list[i]);
      } catch (err) {
        // Ignore
      }
    }
    return true;
  }

  function getAppVersion() {
    try {
      if (isTizen() && tizen.application && typeof tizen.application.getCurrentApplication === 'function') {
        var app = tizen.application.getCurrentApplication();
        if (app && app.appInfo && app.appInfo.version) {
          return String(app.appInfo.version);
        }
      }
    } catch (e) {
      // Fallback
    }
    return APP_VERSION;
  }

  function exitApp() {
    try {
      if (isTizen() && tizen.application && typeof tizen.application.getCurrentApplication === 'function') {
        tizen.application.getCurrentApplication().exit();
        return true;
      }
    } catch (e) {
      // Ignore
    }
    return false;
  }

  function standbyOrSleep() {
    if (isTizen() && tizen.power) {
      try {
        if (typeof tizen.power.setScreenState === 'function') {
          tizen.power.setScreenState('OFF');
          return { ok: true, method: 'setScreenState' };
        }
      } catch (e) {
        // Try legacy power.request
      }

      try {
        if (typeof tizen.power.request === 'function') {
          tizen.power.request('SCREEN', 'SCREEN_OFF');
          return { ok: true, method: 'powerRequest' };
        }
      } catch (e2) {
        // Fallback to overlay
      }
    }
    return { ok: false, method: 'overlay' };
  }

  function wakeScreen() {
    if (isTizen() && tizen.power) {
      try {
        if (typeof tizen.power.setScreenState === 'function') {
          tizen.power.setScreenState('ON');
          return true;
        }
      } catch (e) {
        // Try legacy
      }

      try {
        if (typeof tizen.power.request === 'function') {
          tizen.power.request('SCREEN', 'SCREEN_NORMAL');
          return true;
        }
      } catch (e2) {
        // Ignore
      }
    }
    return false;
  }

  function isOnline() {
    try {
      if (hasWebapis() && webapis.network && typeof webapis.network.getActiveConnectionType === 'function') {
        var connType = webapis.network.getActiveConnectionType();
        // 0 = DISCONNECTED in Tizen webapis.network
        if (connType === 0) {
          return false;
        }
        return true;
      }
    } catch (e) {
      // Fallback to navigator.onLine
    }

    if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
      return navigator.onLine;
    }
    return true;
  }

  function onNetworkChange(callback) {
    if (typeof callback !== 'function') {
      return function () {};
    }

    var unsubs = [];

    if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
      var handleOnline = function () {
        callback(true, 'browser');
      };
      var handleOffline = function () {
        callback(false, 'browser');
      };
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      unsubs.push(function () {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
      });
    }

    try {
      if (hasWebapis() && webapis.network && typeof webapis.network.addNetworkStateChangeListener === 'function') {
        var listenerId = webapis.network.addNetworkStateChangeListener(function (value) {
          // 1 = GATEWAY_CONNECTED / 2 = GATEWAY_DISCONNECTED or similar; also re-check isOnline()
          var connected = isOnline();
          if (typeof value === 'number') {
            if (value === 2 || value === 0) {
              connected = false;
            } else if (value === 1 || value === 4 || value === 5) {
              connected = true;
            }
          }
          callback(connected, 'webapis');
        });
        unsubs.push(function () {
          try {
            if (typeof webapis.network.removeNetworkStateChangeListener === 'function') {
              webapis.network.removeNetworkStateChangeListener(listenerId);
            }
          } catch (err) {
            // Ignore
          }
        });
      }
    } catch (e) {
      // Ignore
    }

    return function () {
      for (var i = 0; i < unsubs.length; i++) {
        try {
          unsubs[i]();
        } catch (err) {
          // Ignore
        }
      }
    };
  }

  function getVoiceCapabilities() {
    var hasWebSpeech = false;
    if (typeof window !== 'undefined') {
      hasWebSpeech = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    }
    var hasTizenVoice = false;
    try {
      hasTizenVoice = Boolean(
        (hasWebapis() && webapis.voice) ||
        (isTizen() && tizen.speech)
      );
    } catch (e) {
      hasTizenVoice = false;
    }

    if (hasWebSpeech) {
      return { supported: true, engine: 'web-speech' };
    }
    if (hasTizenVoice) {
      return { supported: true, engine: 'tizen-voice' };
    }
    return { supported: false, engine: 'none' };
  }

  function getSystemLocale() {
    try {
      if (hasWebapis() && webapis.productinfo) {
        if (typeof webapis.productinfo.getSystemLocale === 'function') {
          var wLocale = webapis.productinfo.getSystemLocale();
          if (wLocale) {
            return String(wLocale);
          }
        }
      }
    } catch (e) {
      // Ignore
    }

    try {
      if (isTizen() && tizen.systeminfo && typeof tizen.systeminfo.getCapability === 'function') {
        var capLang = tizen.systeminfo.getCapability('http://tizen.org/feature/platform.native.api.version');
        if (capLang && typeof navigator !== 'undefined' && navigator.language) {
          return String(navigator.language);
        }
      }
    } catch (e2) {
      // Ignore
    }

    try {
      if (typeof navigator !== 'undefined') {
        if (Array.isArray(navigator.languages) && navigator.languages.length && navigator.languages[0]) {
          return String(navigator.languages[0]);
        }
        if (navigator.language) {
          return String(navigator.language);
        }
        if (navigator.userLanguage) {
          return String(navigator.userLanguage);
        }
      }
    } catch (e3) {
      // Ignore
    }

    return 'en-US';
  }

  function startVoiceSearch(options) {
    var opts = options || {};
    var defaultVoiceLang = (root && root.AppI18n && typeof root.AppI18n.getVoiceLocale === 'function')
      ? root.AppI18n.getVoiceLocale()
      : (getSystemLocale().toLowerCase().indexOf('tr') === 0 ? 'tr-TR' : 'en-US');
    var lang = opts.lang || defaultVoiceLang;
    var onResult = typeof opts.onResult === 'function' ? opts.onResult : function () {};
    var onError = typeof opts.onError === 'function' ? opts.onError : function () {};
    var onEnd = typeof opts.onEnd === 'function' ? opts.onEnd : function () {};
    var onStart = typeof opts.onStart === 'function' ? opts.onStart : function () {};

    var caps = getVoiceCapabilities();

    if (caps.engine === 'web-speech' && typeof window !== 'undefined') {
      var SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
      try {
        var rec = new SpeechRec();
        rec.lang = lang;
        rec.continuous = false;
        rec.interimResults = true;
        rec.maxAlternatives = 1;

        rec.onstart = function () {
          onStart();
        };
        rec.onresult = function (event) {
          var transcript = '';
          var isFinal = false;
          for (var i = event.resultIndex; i < event.results.length; i++) {
            transcript += event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              isFinal = true;
            }
          }
          onResult(transcript.trim(), isFinal);
        };
        rec.onerror = function (event) {
          onError({
            code: (event && event.error) || 'SPEECH_ERROR',
            message: 'Sesli arama hatası: ' + ((event && event.error) || 'bilinmeyen')
          });
        };
        rec.onend = function () {
          onEnd();
        };

        rec.start();
        return {
          engine: 'web-speech',
          stop: function () {
            try { rec.stop(); } catch (e) {}
          },
          abort: function () {
            try { rec.abort(); } catch (e) {}
          }
        };
      } catch (err) {
        onError({ code: 'START_FAILED', message: err.message || 'Sesli arama başlatılamadı' });
        return { engine: 'none', stop: function () {}, abort: function () {} };
      }
    }

    if (caps.engine === 'tizen-voice') {
      try {
        if (hasWebapis() && webapis.voice && typeof webapis.voice.startRecognition === 'function') {
          onStart();
          webapis.voice.startRecognition(
            lang,
            function (text) {
              onResult(String(text || '').trim(), true);
              onEnd();
            },
            function (err) {
              onError({ code: 'TIZEN_VOICE_ERROR', message: String(err || 'Tizen ses hatası') });
              onEnd();
            }
          );
          return {
            engine: 'tizen-voice',
            stop: function () {
              try {
                if (typeof webapis.voice.stopRecognition === 'function') {
                  webapis.voice.stopRecognition();
                }
              } catch (e) {}
            },
            abort: function () {
              try {
                if (typeof webapis.voice.stopRecognition === 'function') {
                  webapis.voice.stopRecognition();
                }
              } catch (e) {}
            }
          };
        }
      } catch (err2) {
        onError({ code: 'TIZEN_VOICE_FAILED', message: err2.message || 'Tizen sesli arama hatası' });
        return { engine: 'none', stop: function () {}, abort: function () {} };
      }
    }

    onError({
      code: 'NOT_SUPPORTED',
      message: 'Sesli arama bu TV veya tarayıcıda desteklenmiyor. Ekran klavyesini kullanabilirsiniz.'
    });
    return {
      engine: 'none',
      stop: function () {},
      abort: function () {}
    };
  }

  function openExternalUrl(url) {
    if (!url) {
      return { ok: false, fallbackQr: false };
    }
    try {
      if (isTizen() && tizen.application && typeof tizen.application.launchAppControl === 'function' && typeof tizen.ApplicationControl === 'function') {
        var appControl = new tizen.ApplicationControl(
          'http://tizen.org/appcontrol/operation/view',
          url
        );
        tizen.application.launchAppControl(
          appControl,
          null,
          function () {},
          function () {}
        );
        return { ok: true, fallbackQr: false };
      }
    } catch (e) {
      // Fallback to QR
    }
    return { ok: false, fallbackQr: true };
  }

  function getDeviceInfo() {
    var modelName = 'Web Browser';
    var firmware = '';
    var networkType = isOnline() ? 'online' : 'offline';

    try {
      if (hasWebapis() && webapis.productinfo) {
        if (typeof webapis.productinfo.getRealModel === 'function') {
          modelName = webapis.productinfo.getRealModel() || modelName;
        } else if (typeof webapis.productinfo.getModel === 'function') {
          modelName = webapis.productinfo.getModel() || modelName;
        }
        if (typeof webapis.productinfo.getFirmware === 'function') {
          firmware = webapis.productinfo.getFirmware() || '';
        }
      }
    } catch (e) {
      // Ignore
    }

    return {
      isTizen: isTizen(),
      tizenVersion: getTizenVersion(),
      modelName: modelName,
      firmware: firmware,
      networkType: networkType,
      appVersion: getAppVersion()
    };
  }

  var TizenBridge = {
    APP_VERSION: APP_VERSION,
    KEY_CODES: KEY_CODES,
    REMOTE_KEYS: REMOTE_KEYS,
    isTizen: isTizen,
    hasWebapis: hasWebapis,
    getTizenVersion: getTizenVersion,
    registerKeys: registerKeys,
    unregisterKeys: unregisterKeys,
    getAppVersion: getAppVersion,
    exitApp: exitApp,
    standbyOrSleep: standbyOrSleep,
    wakeScreen: wakeScreen,
    isOnline: isOnline,
    onNetworkChange: onNetworkChange,
    getSystemLocale: getSystemLocale,
    getVoiceCapabilities: getVoiceCapabilities,
    startVoiceSearch: startVoiceSearch,
    openExternalUrl: openExternalUrl,
    getDeviceInfo: getDeviceInfo
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TizenBridge;
  }
  if (root) {
    root.TizenBridge = TizenBridge;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
