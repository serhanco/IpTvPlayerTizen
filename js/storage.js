(function (root) {
  'use strict';

  var DB_NAME = 'alfa_iptv_db';
  var DB_VERSION = 1;
  var STORE_PLAYLISTS = 'playlists';
  var STORE_PARSED = 'parsed';

  var THEMES = ['ocean', 'emerald', 'sunset', 'amethyst', 'ruby', 'silver'];
  var DEFAULT_THEME = 'ocean';
  var LANGUAGES = ['auto', 'en', 'tr'];
  var DEFAULT_LANGUAGE = 'auto';

  var KEYS = {
    THEME: 'alfa_iptv_theme',
    LANGUAGE: 'alfa_iptv_language',
    SLEEP_TIMER: 'alfa_iptv_sleep_timer',
    EXPERIMENTAL: 'alfa_iptv_experimental',
    PLAYLISTS: 'alfa_iptv_playlists',
    ACTIVE_PLAYLIST: 'alfa_iptv_active_playlist',
    FAVORITES: 'alfa_iptv_favorites',
    RECENT: 'alfa_iptv_recent',
    TMDB_API_KEY: 'alfa_iptv_tmdb_key',
    XTREAM_CONFIG: 'alfa_iptv_xtream_config'
  };

  var DEFAULT_EXPERIMENTAL = {
    pictureMode: 'standard',
    brightness: 100,
    contrast: 100,
    decoder: 'auto'
  };

  // In-memory fallbacks for environments without localStorage / IndexedDB
  var memoryLocal = {};
  var memoryIdb = {
    playlists: {},
    parsed: {}
  };
  var dbPromise = null;

  function hasLocalStorage() {
    try {
      return typeof localStorage !== 'undefined' && localStorage !== null;
    } catch (e) {
      return false;
    }
  }

  function readLocal(key, fallback) {
    try {
      var raw = hasLocalStorage() ? localStorage.getItem(key) : memoryLocal[key];
      if (raw === null || raw === undefined) {
        return fallback;
      }
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }

  function writeLocal(key, value) {
    try {
      var raw = JSON.stringify(value);
      if (hasLocalStorage()) {
        localStorage.setItem(key, raw);
      } else {
        memoryLocal[key] = raw;
      }
      return true;
    } catch (e) {
      return false;
    }
  }

  function removeLocal(key) {
    try {
      if (hasLocalStorage()) {
        localStorage.removeItem(key);
      } else {
        delete memoryLocal[key];
      }
    } catch (e) {
      // Ignore
    }
  }

  // --- Theme ---
  function getTheme() {
    var saved = readLocal(KEYS.THEME, DEFAULT_THEME);
    if (THEMES.indexOf(saved) !== -1) {
      return saved;
    }
    return DEFAULT_THEME;
  }

  function setTheme(theme) {
    var valid = THEMES.indexOf(theme) !== -1 ? theme : DEFAULT_THEME;
    writeLocal(KEYS.THEME, valid);
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('data-theme', valid);
    }
    return valid;
  }

  // --- Language ---
  function getLanguage() {
    var saved = readLocal(KEYS.LANGUAGE, DEFAULT_LANGUAGE);
    if (LANGUAGES.indexOf(saved) !== -1) {
      return saved;
    }
    return DEFAULT_LANGUAGE;
  }

  function setLanguage(lang) {
    var valid = LANGUAGES.indexOf(lang) !== -1 ? lang : DEFAULT_LANGUAGE;
    writeLocal(KEYS.LANGUAGE, valid);
    return valid;
  }

  // --- TMDB & Xtream ---
  function getTmdbApiKey() {
    return readLocal(KEYS.TMDB_API_KEY, '');
  }

  function setTmdbApiKey(key) {
    var val = String(key || '').trim();
    writeLocal(KEYS.TMDB_API_KEY, val);
    return val;
  }

  function getXtreamConfig() {
    return readLocal(KEYS.XTREAM_CONFIG, null);
  }

  function setXtreamConfig(cfg) {
    if (!cfg) {
      removeLocal(KEYS.XTREAM_CONFIG);
      return null;
    }
    var next = {
      server: String(cfg.server || '').trim(),
      username: String(cfg.username || '').trim(),
      password: String(cfg.password || '').trim()
    };
    writeLocal(KEYS.XTREAM_CONFIG, next);
    return next;
  }

  // --- Sleep Timer ---
  function getSleepTimer() {
    return readLocal(KEYS.SLEEP_TIMER, null);
  }

  function setSleepTimer(data) {
    writeLocal(KEYS.SLEEP_TIMER, data);
    return data;
  }

  function clearSleepTimer() {
    removeLocal(KEYS.SLEEP_TIMER);
  }

  // --- Experimental Settings ---
  function getExperimentalSettings() {
    var saved = readLocal(KEYS.EXPERIMENTAL, {});
    return {
      pictureMode: saved.pictureMode || DEFAULT_EXPERIMENTAL.pictureMode,
      brightness: typeof saved.brightness === 'number' ? saved.brightness : DEFAULT_EXPERIMENTAL.brightness,
      contrast: typeof saved.contrast === 'number' ? saved.contrast : DEFAULT_EXPERIMENTAL.contrast,
      decoder: saved.decoder || DEFAULT_EXPERIMENTAL.decoder
    };
  }

  function setExperimentalSettings(partial) {
    var current = getExperimentalSettings();
    var next = {
      pictureMode: (partial && partial.pictureMode) || current.pictureMode,
      brightness: partial && typeof partial.brightness === 'number' ? partial.brightness : current.brightness,
      contrast: partial && typeof partial.contrast === 'number' ? partial.contrast : current.contrast,
      decoder: (partial && partial.decoder) || current.decoder
    };
    writeLocal(KEYS.EXPERIMENTAL, next);
    return next;
  }

  // --- Playlist Metadata & Active ID ---
  function getPlaylists() {
    var list = readLocal(KEYS.PLAYLISTS, []);
    return Array.isArray(list) ? list : [];
  }

  function savePlaylistMeta(meta) {
    if (!meta || !meta.id) {
      return getPlaylists();
    }
    var list = getPlaylists();
    var found = false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === meta.id) {
        list[i] = meta;
        found = true;
        break;
      }
    }
    if (!found) {
      list.unshift(meta);
    }
    writeLocal(KEYS.PLAYLISTS, list);
    return list;
  }

  function removePlaylistMeta(id) {
    var list = getPlaylists().filter(function (item) {
      return item.id !== id;
    });
    writeLocal(KEYS.PLAYLISTS, list);
    if (getActivePlaylistId() === id) {
      setActivePlaylistId(list.length ? list[0].id : null);
    }
    return list;
  }

  function getActivePlaylistId() {
    return readLocal(KEYS.ACTIVE_PLAYLIST, null);
  }

  function setActivePlaylistId(id) {
    if (!id) {
      removeLocal(KEYS.ACTIVE_PLAYLIST);
      return null;
    }
    writeLocal(KEYS.ACTIVE_PLAYLIST, id);
    return id;
  }

  // --- Favorites ---
  function getFavorites() {
    var list = readLocal(KEYS.FAVORITES, []);
    return Array.isArray(list) ? list : [];
  }

  function isFavorite(id) {
    var favs = getFavorites();
    for (var i = 0; i < favs.length; i++) {
      if (favs[i].id === id) {
        return true;
      }
    }
    return false;
  }

  function toggleFavorite(channel) {
    if (!channel || !channel.id) {
      return { added: false, favorites: getFavorites() };
    }
    var favs = getFavorites();
    var idx = -1;
    for (var i = 0; i < favs.length; i++) {
      if (favs[i].id === channel.id) {
        idx = i;
        break;
      }
    }
    var added = false;
    if (idx !== -1) {
      favs.splice(idx, 1);
    } else {
      favs.unshift({
        id: channel.id,
        name: channel.name || '',
        url: channel.url || '',
        logo: channel.logo || '',
        group: channel.group || '',
        category: channel.category || 'live',
        quality: channel.quality || ''
      });
      added = true;
    }
    writeLocal(KEYS.FAVORITES, favs);
    return { added: added, favorites: favs };
  }

  // --- Recent Channels ---
  function getRecentChannels(limit) {
    var list = readLocal(KEYS.RECENT, []);
    if (!Array.isArray(list)) {
      return [];
    }
    return typeof limit === 'number' ? list.slice(0, limit) : list;
  }

  function addRecentChannel(channel) {
    if (!channel || !channel.id) {
      return getRecentChannels();
    }
    var list = getRecentChannels().filter(function (item) {
      return item.id !== channel.id;
    });
    list.unshift({
      id: channel.id,
      name: channel.name || '',
      url: channel.url || '',
      logo: channel.logo || '',
      group: channel.group || '',
      category: channel.category || 'live',
      quality: channel.quality || '',
      watchedAt: Date.now()
    });
    if (list.length > 30) {
      list = list.slice(0, 30);
    }
    writeLocal(KEYS.RECENT, list);
    return list;
  }

  // --- IndexedDB for Large Playlists & Parsed Caches ---
  function openDb() {
    if (typeof indexedDB === 'undefined') {
      return Promise.resolve(null);
    }
    if (dbPromise) {
      return dbPromise;
    }
    dbPromise = new Promise(function (resolve) {
      try {
        var req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = function (event) {
          var db = event.target.result;
          if (!db.objectStoreNames.contains(STORE_PLAYLISTS)) {
            db.createObjectStore(STORE_PLAYLISTS, { keyPath: 'id' });
          }
          if (!db.objectStoreNames.contains(STORE_PARSED)) {
            db.createObjectStore(STORE_PARSED, { keyPath: 'id' });
          }
        };
        req.onsuccess = function (event) {
          resolve(event.target.result);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (e) {
        resolve(null);
      }
    });
    return dbPromise;
  }

  function savePlaylistData(id, rawText, parsedData) {
    if (!id) {
      return Promise.resolve(false);
    }
    var now = Date.now();
    return openDb().then(function (db) {
      if (!db) {
        if (typeof rawText === 'string') {
          memoryIdb.playlists[id] = { id: id, rawText: rawText, updatedAt: now };
        }
        if (parsedData) {
          memoryIdb.parsed[id] = { id: id, parsedData: parsedData, updatedAt: now };
        }
        return true;
      }

      return new Promise(function (resolve, reject) {
        try {
          var tx = db.transaction([STORE_PLAYLISTS, STORE_PARSED], 'readwrite');
          if (typeof rawText === 'string') {
            tx.objectStore(STORE_PLAYLISTS).put({ id: id, rawText: rawText, updatedAt: now });
          }
          if (parsedData) {
            tx.objectStore(STORE_PARSED).put({ id: id, parsedData: parsedData, updatedAt: now });
          }
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { reject(tx.error || new Error('IndexedDB write failed')); };
        } catch (err) {
          reject(err);
        }
      });
    });
  }

  function getPlaylistData(id) {
    if (!id) {
      return Promise.resolve(null);
    }
    return openDb().then(function (db) {
      if (!db) {
        var rawMem = memoryIdb.playlists[id];
        var parsedMem = memoryIdb.parsed[id];
        if (!rawMem && !parsedMem) {
          return null;
        }
        return {
          id: id,
          rawText: rawMem ? rawMem.rawText : null,
          parsedData: parsedMem ? parsedMem.parsedData : null,
          updatedAt: (parsedMem && parsedMem.updatedAt) || (rawMem && rawMem.updatedAt) || 0
        };
      }

      return new Promise(function (resolve) {
        try {
          var tx = db.transaction([STORE_PLAYLISTS, STORE_PARSED], 'readonly');
          var rawReq = tx.objectStore(STORE_PLAYLISTS).get(id);
          var parsedReq = tx.objectStore(STORE_PARSED).get(id);
          tx.oncomplete = function () {
            var rawRes = rawReq.result;
            var parsedRes = parsedReq.result;
            if (!rawRes && !parsedRes) {
              resolve(null);
              return;
            }
            resolve({
              id: id,
              rawText: rawRes ? rawRes.rawText : null,
              parsedData: parsedRes ? parsedRes.parsedData : null,
              updatedAt: (parsedRes && parsedRes.updatedAt) || (rawRes && rawRes.updatedAt) || 0
            });
          };
          tx.onerror = function () {
            resolve(null);
          };
        } catch (err) {
          resolve(null);
        }
      });
    });
  }

  function deletePlaylistData(id) {
    if (!id) {
      return Promise.resolve(false);
    }
    return openDb().then(function (db) {
      if (!db) {
        delete memoryIdb.playlists[id];
        delete memoryIdb.parsed[id];
        return true;
      }
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction([STORE_PLAYLISTS, STORE_PARSED], 'readwrite');
          tx.objectStore(STORE_PLAYLISTS).delete(id);
          tx.objectStore(STORE_PARSED).delete(id);
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (err) {
          resolve(false);
        }
      });
    });
  }

  function clearAllPlaylists() {
    writeLocal(KEYS.PLAYLISTS, []);
    removeLocal(KEYS.ACTIVE_PLAYLIST);
    return openDb().then(function (db) {
      if (!db) {
        memoryIdb.playlists = {};
        memoryIdb.parsed = {};
        return true;
      }
      return new Promise(function (resolve) {
        try {
          var tx = db.transaction([STORE_PLAYLISTS, STORE_PARSED], 'readwrite');
          tx.objectStore(STORE_PLAYLISTS).clear();
          tx.objectStore(STORE_PARSED).clear();
          tx.oncomplete = function () { resolve(true); };
          tx.onerror = function () { resolve(false); };
        } catch (err) {
          resolve(false);
        }
      });
    });
  }

  var AppStorage = {
    THEMES: THEMES,
    DEFAULT_THEME: DEFAULT_THEME,
    LANGUAGES: LANGUAGES,
    DEFAULT_LANGUAGE: DEFAULT_LANGUAGE,
    DEFAULT_EXPERIMENTAL: DEFAULT_EXPERIMENTAL,
    getTheme: getTheme,
    setTheme: setTheme,
    getLanguage: getLanguage,
    setLanguage: setLanguage,
    getTmdbApiKey: getTmdbApiKey,
    setTmdbApiKey: setTmdbApiKey,
    getXtreamConfig: getXtreamConfig,
    setXtreamConfig: setXtreamConfig,
    getSleepTimer: getSleepTimer,
    setSleepTimer: setSleepTimer,
    clearSleepTimer: clearSleepTimer,
    getExperimentalSettings: getExperimentalSettings,
    setExperimentalSettings: setExperimentalSettings,
    getPlaylists: getPlaylists,
    savePlaylistMeta: savePlaylistMeta,
    removePlaylistMeta: removePlaylistMeta,
    getActivePlaylistId: getActivePlaylistId,
    setActivePlaylistId: setActivePlaylistId,
    getFavorites: getFavorites,
    isFavorite: isFavorite,
    toggleFavorite: toggleFavorite,
    getRecentChannels: getRecentChannels,
    addRecentChannel: addRecentChannel,
    savePlaylistData: savePlaylistData,
    getPlaylistData: getPlaylistData,
    deletePlaylistData: deletePlaylistData,
    clearAllPlaylists: clearAllPlaylists
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AppStorage;
  }
  if (root) {
    root.AppStorage = AppStorage;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
