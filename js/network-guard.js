(function (root) {
  'use strict';

  var DEFAULT_BACKOFF = [1500, 3000, 5000, 8000, 12000];

  function createNetworkGuard(options) {
    var opts = options || {};
    var maxRetries = typeof opts.maxRetries === 'number' ? opts.maxRetries : 5;
    var backoffMs = Array.isArray(opts.backoffMs) && opts.backoffMs.length ? opts.backoffMs : DEFAULT_BACKOFF;
    var isOnlineFn = typeof opts.isOnline === 'function'
      ? opts.isOnline
      : function () {
          if (root && root.TizenBridge && typeof root.TizenBridge.isOnline === 'function') {
            return root.TizenBridge.isOnline();
          }
          if (typeof navigator !== 'undefined' && typeof navigator.onLine === 'boolean') {
            return navigator.onLine;
          }
          return true;
        };

    var activeSessionId = 0;
    var state = isOnlineFn() ? 'online' : 'offline';
    var attempt = 0;
    var reconnectTimer = null;
    var wasInterruptedByOffline = false;
    var listeners = [];
    var reconnectHandler = typeof opts.onReconnect === 'function' ? opts.onReconnect : null;
    var bridgeUnsub = null;

    function clearTimer() {
      if (reconnectTimer !== null) {
        clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    }

    function emit(extra) {
      var payload = {
        state: state,
        sessionId: activeSessionId,
        attempt: attempt,
        maxRetries: maxRetries,
        isOnline: isOnlineFn(),
        message: extra && extra.message ? extra.message : ''
      };
      for (var i = 0; i < listeners.length; i++) {
        try {
          listeners[i](payload);
        } catch (e) {
          // Ignore listener errors
        }
      }
    }

    function startSession() {
      clearTimer();
      activeSessionId += 1;
      attempt = 0;
      wasInterruptedByOffline = false;
      state = isOnlineFn() ? 'online' : 'offline';
      emit({ message: state === 'offline' ? 'İnternet bağlantısı yok' : '' });
      return activeSessionId;
    }

    function endSession(sessionId) {
      if (typeof sessionId === 'number' && sessionId !== activeSessionId) {
        return false;
      }
      clearTimer();
      activeSessionId = 0;
      attempt = 0;
      wasInterruptedByOffline = false;
      state = isOnlineFn() ? 'online' : 'offline';
      emit({ message: '' });
      return true;
    }

    function markPlaying(sessionId) {
      // Session guard: ignore events from old/stale sessions
      if (sessionId !== activeSessionId || activeSessionId === 0) {
        return false;
      }
      clearTimer();
      attempt = 0;
      wasInterruptedByOffline = false;
      state = 'connected';
      emit({ message: '' });
      return true;
    }

    function markStreamError(sessionId, reason) {
      // Session guard: ignore stale errors from previous channels
      if (sessionId !== activeSessionId || activeSessionId === 0) {
        return false;
      }

      clearTimer();

      if (!isOnlineFn()) {
        wasInterruptedByOffline = true;
        state = 'offline';
        emit({ message: 'İnternet bağlantısı kesildi' });
        return true;
      }

      if (attempt >= maxRetries) {
        state = 'offline';
        emit({ message: reason || 'Yayın bağlantısı kurulamadı' });
        return false;
      }

      attempt += 1;
      state = 'reconnecting';
      emit({
        message: 'Yeniden bağlanıyor... (' + attempt + '/' + maxRetries + ')'
      });

      var delay = backoffMs[Math.min(attempt - 1, backoffMs.length - 1)];
      var capturedSession = sessionId;
      var capturedAttempt = attempt;

      reconnectTimer = setTimeout(function () {
        reconnectTimer = null;
        // Re-verify session is still active when timer fires
        if (capturedSession !== activeSessionId || activeSessionId === 0) {
          return;
        }
        if (reconnectHandler) {
          reconnectHandler(capturedSession, capturedAttempt);
        }
      }, delay);

      return true;
    }

    function handleOnline() {
      var prevState = state;
      state = 'online';
      emit({ message: 'Bağlantı yeniden kuruldu' });

      if (activeSessionId > 0 && (wasInterruptedByOffline || prevState === 'offline' || prevState === 'reconnecting')) {
        wasInterruptedByOffline = false;
        attempt = 0;
        clearTimer();
        state = 'reconnecting';
        emit({ message: 'Yeniden bağlanıyor...' });
        if (reconnectHandler) {
          reconnectHandler(activeSessionId, 1);
        }
      }
    }

    function handleOffline() {
      clearTimer();
      if (activeSessionId > 0) {
        wasInterruptedByOffline = true;
      }
      state = 'offline';
      emit({ message: 'İnternet bağlantısı kesildi' });
    }

    function onStateChange(fn) {
      if (typeof fn !== 'function') {
        return function () {};
      }
      listeners.push(fn);
      return function () {
        listeners = listeners.filter(function (item) {
          return item !== fn;
        });
      };
    }

    function setReconnectHandler(fn) {
      reconnectHandler = typeof fn === 'function' ? fn : null;
    }

    function getState() {
      return {
        state: state,
        activeSessionId: activeSessionId,
        attempt: attempt,
        maxRetries: maxRetries,
        isOnline: isOnlineFn()
      };
    }

    function bindBridge() {
      if (bridgeUnsub) {
        return;
      }
      if (root && root.TizenBridge && typeof root.TizenBridge.onNetworkChange === 'function') {
        bridgeUnsub = root.TizenBridge.onNetworkChange(function (online) {
          if (online) {
            handleOnline();
          } else {
            handleOffline();
          }
        });
      }
    }

    function destroy() {
      clearTimer();
      listeners = [];
      reconnectHandler = null;
      if (bridgeUnsub) {
        bridgeUnsub();
        bridgeUnsub = null;
      }
    }

    if (!opts.skipAutoBind) {
      bindBridge();
    }

    return {
      startSession: startSession,
      endSession: endSession,
      markPlaying: markPlaying,
      markStreamError: markStreamError,
      handleOnline: handleOnline,
      handleOffline: handleOffline,
      onStateChange: onStateChange,
      setReconnectHandler: setReconnectHandler,
      getState: getState,
      destroy: destroy
    };
  }

  var NetworkGuard = createNetworkGuard();
  NetworkGuard.create = createNetworkGuard;

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = NetworkGuard;
  }
  if (root) {
    root.NetworkGuard = NetworkGuard;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
