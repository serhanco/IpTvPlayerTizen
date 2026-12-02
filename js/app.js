/* ==========================================================================
   js/app.js - Main UI Controller for Alfa IPTV (Tizen TV 16:9)
   ========================================================================== */
(function (global) {
  'use strict';

  var PAGE_SIZE_LIVE = 60;
  var PAGE_SIZE_GRID = 40;
  var ALL_GROUP_TOKEN = '__ALL__';

  var SAMPLE_M3U = [
    '#EXTM3U',
    '#EXTINF:-1 group-title="National" tvg-logo="",HD: TRT 1',
    'https://tv-trt1.medya.trt.com.tr/master.m3u8',
    '#EXTINF:-1 group-title="News" tvg-logo="",FULL HD: TRT Haber',
    'https://tv-trthaber.medya.trt.com.tr/master.m3u8',
    '#EXTINF:-1 group-title="Documentary" tvg-logo="",HD: TRT Belgesel',
    'https://tv-trtbelgesel.medya.trt.com.tr/master.m3u8',
    '#EXTINF:-1 group-title="Sports" tvg-logo="",FULL HD: TRT Spor',
    'https://tv-trtspor1.medya.trt.com.tr/master.m3u8',
    '#EXTINF:-1,SD: Sample Stream (Big Buck Bunny)',
    'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
    '#EXTINF:-1,Sample Movie 2023',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/BigBuckBunny.mp4',
    '#EXTINF:-1,Sample Series S01-E01',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/ElephantsDream.mp4',
    '#EXTINF:-1,Sample Series S01-E02',
    'https://commondatastorage.googleapis.com/gtv-videos-bucket/sample/Sintel.mp4'
  ].join('\n');

  var state = {
    view: 'live',
    data: {
      live: [],
      movies: [],
      series: [],
      seriesGroups: [],
      groups: { live: [], movies: [], series: [] },
      stats: { total: 0, live: 0, movies: 0, series: 0, seriesCount: 0 }
    },
    filters: { live: ALL_GROUP_TOKEN, movies: ALL_GROUP_TOKEN, series: ALL_GROUP_TOKEN },
    pages: { live: 1, movies: 1, series: 1 },
    selectedLiveItem: null,
    previewPlayingId: null,
    activeSeriesContext: null,
    toastTimer: null,
    sleepInterval: null,
    lastUpdateResult: null,
    dpad: null
  };

  function $(id) {
    return document.getElementById(id);
  }

  function showToast(msg) {
    var el = $('appToast');
    if (!el || !msg) return;
    el.textContent = msg;
    el.classList.remove('hidden');
    if (state.toastTimer) clearTimeout(state.toastTimer);
    state.toastTimer = setTimeout(function () {
      el.classList.add('hidden');
    }, 3500);
  }

  function t(key, vars) {
    if (global.AppI18n && typeof global.AppI18n.t === 'function') {
      return global.AppI18n.t(key, vars);
    }
    return key;
  }

  function formatTime(date) {
    var h = String(date.getHours()).padStart(2, '0');
    var m = String(date.getMinutes()).padStart(2, '0');
    return h + ':' + m;
  }

  function formatCountdown(ms) {
    var totalSec = Math.max(0, Math.ceil(ms / 1000));
    var mins = Math.floor(totalSec / 60);
    var secs = totalSec % 60;
    return String(mins).padStart(2, '0') + ':' + String(secs).padStart(2, '0');
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // --- Clock ---
  function startClock() {
    function tick() {
      var el = $('topClock');
      if (el) el.textContent = formatTime(new Date());
    }
    tick();
    setInterval(tick, 15000);
  }

  // --- Language / i18n ---
  function refreshLocalizedControls() {
    if (global.AppI18n) {
      global.AppI18n.applyTranslations(document);
      var pref = global.AppI18n.getLanguagePreference();
      var langBtns = document.querySelectorAll('#languageSelectorRow .lang-opt');
      for (var i = 0; i < langBtns.length; i++) {
        langBtns[i].classList.toggle('btn--primary', langBtns[i].getAttribute('data-lang-pref') === pref);
      }
      var voiceBadge = $('navVoiceBadge');
      if (voiceBadge) {
        voiceBadge.textContent = global.AppI18n.getLanguage().toUpperCase();
      }
    }

    var sleepBtns = document.querySelectorAll('.sleep-opt');
    for (var s = 0; s < sleepBtns.length; s++) {
      var mins = sleepBtns[s].getAttribute('data-minutes');
      sleepBtns[s].textContent = t('settings.sleepMin', { min: mins });
    }

    updateSleepUi();
    renderLivePreview(state.selectedLiveItem);
    if (state.view === 'live') renderLiveView();
    else if (state.view === 'movies') renderMoviesView();
    else if (state.view === 'series') renderSeriesView();
    else if (state.view === 'favorites') renderFavoritesView();
    else if (state.view === 'search') renderSearchResults($('searchInput').value);
    else if (state.view === 'settings') renderSavedPlaylists();
  }

  function applyLanguagePreference(pref) {
    if (global.AppI18n) {
      global.AppI18n.setLanguage(pref);
    }
    refreshLocalizedControls();
  }

  // --- Theme ---
  function applyTheme(themeId) {
    var valid = (global.AppStorage && global.AppStorage.THEMES) || ['ocean', 'emerald', 'sunset', 'amethyst', 'ruby', 'silver'];
    var id = valid.indexOf(themeId) !== -1 ? themeId : 'ocean';
    document.documentElement.setAttribute('data-theme', id);
    if (global.AppStorage) global.AppStorage.setTheme(id);

    var btns = document.querySelectorAll('#themeGrid .theme-btn');
    for (var i = 0; i < btns.length; i++) {
      btns[i].classList.toggle('is-active', btns[i].getAttribute('data-theme-id') === id);
    }
  }

  // --- Sleep Timer ---
  function updateSleepUi() {
    var timer = global.AppStorage ? global.AppStorage.getSleepTimer() : null;
    var pill = $('sleepTimerPill');
    var cd = $('sleepTimerCountdown');
    var osdBadge = $('osdSleepBadge');
    var settingsStatus = $('settingsSleepStatus');

    if (!timer || !timer.expiresAt) {
      if (pill) pill.classList.add('hidden');
      if (osdBadge) osdBadge.classList.add('hidden');
      if (settingsStatus) settingsStatus.textContent = t('common.off');
      return;
    }

    var remaining = timer.expiresAt - Date.now();
    if (remaining <= 0) {
      triggerSleepExpiry();
      return;
    }

    var text = formatCountdown(remaining);
    if (pill) pill.classList.remove('hidden');
    if (cd) cd.textContent = text;
    if (osdBadge) {
      osdBadge.classList.remove('hidden');
      osdBadge.textContent = t('topbar.sleepLabel') + ': ' + text;
    }
    if (settingsStatus) settingsStatus.textContent = t('settings.sleepActive', { time: text });
  }

  function setSleepTimerMinutes(minutes) {
    if (!global.AppStorage) return;
    var expiresAt = Date.now() + minutes * 60 * 1000;
    global.AppStorage.setSleepTimer({ minutes: minutes, expiresAt: expiresAt });
    startSleepTick();
    updateSleepUi();
  }

  function cancelSleepTimer() {
    if (global.AppStorage) global.AppStorage.clearSleepTimer();
    if (state.sleepInterval) {
      clearInterval(state.sleepInterval);
      state.sleepInterval = null;
    }
    updateSleepUi();
  }

  function startSleepTick() {
    if (state.sleepInterval) clearInterval(state.sleepInterval);
    state.sleepInterval = setInterval(updateSleepUi, 1000);
  }

  function triggerSleepExpiry() {
    cancelSleepTimer();
    if (global.AppPlayer && global.AppPlayer.isOpen()) {
      global.AppPlayer.stop(false);
    }
    if (global.TizenBridge && typeof global.TizenBridge.standbyOrSleep === 'function') {
      global.TizenBridge.standbyOrSleep();
    }
    var dim = $('sleepDimOverlay');
    if (dim) {
      dim.classList.remove('hidden');
      dim.setAttribute('aria-hidden', 'false');
      if (state.dpad) {
        state.dpad.setScope('#sleepDimOverlay');
        state.dpad.focus($('btnWakeFromSleep'));
      }
    }
  }

  function wakeFromSleepOverlay() {
    var dim = $('sleepDimOverlay');
    if (dim) {
      dim.classList.add('hidden');
      dim.setAttribute('aria-hidden', 'true');
    }
    if (global.TizenBridge && typeof global.TizenBridge.wakeScreen === 'function') {
      global.TizenBridge.wakeScreen();
    }
    if (state.dpad) {
      state.dpad.setScope(null);
      state.dpad.focusFirst('.sidebar');
    }
  }

  // --- Experimental Settings ---
  function renderExperimentalUi() {
    if (!global.AppStorage) return;
    var exp = global.AppStorage.getExperimentalSettings();
    $('expBrightnessVal').textContent = exp.brightness + '%';
    $('expContrastVal').textContent = exp.contrast + '%';

    var modes = document.querySelectorAll('.exp-mode');
    for (var i = 0; i < modes.length; i++) {
      modes[i].classList.toggle('btn--primary', modes[i].getAttribute('data-mode') === exp.pictureMode);
    }
    var decs = document.querySelectorAll('.exp-decoder');
    for (var j = 0; j < decs.length; j++) {
      decs[j].classList.toggle('btn--primary', decs[j].getAttribute('data-decoder') === exp.decoder);
    }
    if (global.AppPlayer) global.AppPlayer.applyExperimental(exp);
  }

  function updateExperimental(partial) {
    if (!global.AppStorage) return;
    global.AppStorage.setExperimentalSettings(partial);
    renderExperimentalUi();
  }

  // --- View Switching ---
  function switchView(viewId) {
    if (state.view === 'live' && viewId !== 'live' && global.AppPlayer) {
      global.AppPlayer.stopPreview();
      state.previewPlayingId = null;
    }
    state.view = viewId;
    var views = document.querySelectorAll('.stage .view');
    for (var i = 0; i < views.length; i++) {
      views[i].classList.toggle('hidden', views[i].id !== 'view-' + viewId);
    }
    var navBtns = document.querySelectorAll('.sidebar .nav-btn');
    for (var j = 0; j < navBtns.length; j++) {
      navBtns[j].classList.toggle('is-active', navBtns[j].getAttribute('data-view') === viewId);
    }

    if (viewId === 'live') renderLiveView();
    else if (viewId === 'movies') renderMoviesView();
    else if (viewId === 'series') renderSeriesView();
    else if (viewId === 'favorites') renderFavoritesView();
    else if (viewId === 'search') renderSearchResults($('searchInput').value);
    else if (viewId === 'settings') renderSavedPlaylists();
  }

  // --- Playlist Loading & Parsing ---
  function updateCounts() {
    $('countLive').textContent = state.data.live.length;
    $('countMovies').textContent = state.data.movies.length;
    $('countSeries').textContent = state.data.seriesGroups.length;
    var favs = global.AppStorage ? global.AppStorage.getFavorites() : [];
    $('countFavorites').textContent = favs.length;
  }

  function applyParsedPlaylist(meta, parsed) {
    state.data = parsed;
    state.filters = { live: ALL_GROUP_TOKEN, movies: ALL_GROUP_TOKEN, series: ALL_GROUP_TOKEN };
    state.pages = { live: 1, movies: 1, series: 1 };
    state.selectedLiveItem = parsed.live[0] || null;
    $('activePlaylistBadge').textContent = (meta && meta.name) || 'Playlist';
    $('playlistParseStatus').textContent = t('settings.parsedOk', { total: parsed.stats.total });
    updateCounts();
    renderLivePreview(state.selectedLiveItem);
    if (state.view === 'live') renderLiveView();
    else if (state.view === 'movies') renderMoviesView();
    else if (state.view === 'series') renderSeriesView();
    else if (state.view === 'settings') renderSavedPlaylists();
  }

  async function ingestM3uText(name, url, rawText) {
    if (!global.M3UParser || !rawText) return;
    $('playlistParseStatus').textContent = t('settings.parsing', { percent: 0, count: 0 });
    var parsed = await global.M3UParser.parseAsync(rawText, {
      chunkSize: 1200,
      onProgress: function (p) {
        $('playlistParseStatus').textContent = t('settings.parsing', { percent: p.percent, count: p.processed || 0 });
      }
    });

    var id = 'pl_' + Date.now();
    var meta = {
      id: id,
      name: name || 'Playlist',
      url: url || '',
      count: parsed.stats.total,
      updatedAt: Date.now()
    };

    if (global.AppStorage) {
      global.AppStorage.savePlaylistMeta(meta);
      global.AppStorage.setActivePlaylistId(id);
      await global.AppStorage.savePlaylistData(id, rawText, parsed);
    }
    applyParsedPlaylist(meta, parsed);
  }

  async function loadM3uFromUrl(url) {
    var clean = String(url || '').trim();
    if (!clean) return;
    if (global.XtreamClient && typeof global.XtreamClient.detectFromUrl === 'function') {
      var detected = global.XtreamClient.detectFromUrl(clean);
      if (detected) {
        if ($('xtreamServerInput')) $('xtreamServerInput').value = detected.server;
        if ($('xtreamUserInput')) $('xtreamUserInput').value = detected.username;
        if ($('xtreamPassInput')) $('xtreamPassInput').value = detected.password;
        showToast(t('settings.xtreamDetected'));
      }
    }
    $('playlistParseStatus').textContent = t('player.loading');
    try {
      var res = await fetch(clean);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var text = await res.text();
      var name = clean.split('/').pop().split('?')[0] || 'URL Playlist';
      await ingestM3uText(name, clean, text);
    } catch (err) {
      $('playlistParseStatus').textContent = t('settings.playlistError', {
        message: (err && err.message) || 'Error'
      });
    }
  }

  async function connectXtream(server, username, password) {
    if (!global.XtreamClient) return;
    var srv = String(server || '').trim();
    var usr = String(username || '').trim();
    var pwd = String(password || '').trim();
    if (!srv || !usr || !pwd) return;

    if (global.AppStorage && typeof global.AppStorage.setXtreamConfig === 'function') {
      global.AppStorage.setXtreamConfig({ server: srv, username: usr, password: pwd });
    }
    $('playlistParseStatus').textContent = t('settings.xtreamConnecting');
    try {
      var parsed = await global.XtreamClient.fetchPlaylist(srv, usr, pwd, function (p) {
        if (p && p.stage) {
          $('playlistParseStatus').textContent = t('settings.xtreamConnecting') + ' (' + p.stage + ')';
        }
      });
      var id = 'xtream_' + Date.now();
      var meta = {
        id: id,
        name: 'Xtream: ' + usr,
        url: srv,
        count: parsed.stats.total,
        updatedAt: Date.now()
      };
      if (global.AppStorage) {
        global.AppStorage.savePlaylistMeta(meta);
        global.AppStorage.setActivePlaylistId(id);
        await global.AppStorage.savePlaylistData(id, '', parsed);
      }
      applyParsedPlaylist(meta, parsed);
    } catch (err) {
      $('playlistParseStatus').textContent = t('settings.playlistError', {
        message: (err && err.message) || 'Xtream Error'
      });
    }
  }

  function renderSavedPlaylists() {
    var row = $('savedPlaylistsRow');
    if (!row || !global.AppStorage) return;
    var list = global.AppStorage.getPlaylists();
    var activeId = global.AppStorage.getActivePlaylistId();
    row.innerHTML = '';
    if (!list.length) return;

    list.forEach(function (pl) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'btn btn--sm focusable' + (pl.id === activeId ? ' btn--primary' : '');
      btn.textContent = pl.name + ' (' + (pl.count || 0) + ')';
      btn.addEventListener('click', async function () {
        var cached = await global.AppStorage.getPlaylistData(pl.id);
        if (cached && cached.parsed) {
          global.AppStorage.setActivePlaylistId(pl.id);
          applyParsedPlaylist(pl, cached.parsed);
        } else if (pl.url) {
          loadM3uFromUrl(pl.url);
        }
      });
      row.appendChild(btn);
    });
  }

  // --- Group Chips & Paged Rendering ---
  function normalizeGroupList(groups) {
    var raw = (groups || []).filter(function (g) {
      return g && g !== 'Tümü' && g !== 'All';
    });
    return [ALL_GROUP_TOKEN].concat(raw.slice(0, 39));
  }

  function renderGroupChips(stripEl, groups, activeGroup, onSelect) {
    stripEl.innerHTML = '';
    var list = normalizeGroupList(groups);
    list.forEach(function (grp) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'chip focusable' + (grp === activeGroup ? ' is-active' : '');
      btn.textContent = grp === ALL_GROUP_TOKEN ? t('common.all') : grp;
      btn.addEventListener('click', function () {
        onSelect(grp);
      });
      stripEl.appendChild(btn);
    });
  }

  function renderLiveView() {
    renderGroupChips($('liveGroupStrip'), state.data.groups.live, state.filters.live, function (grp) {
      state.filters.live = grp;
      state.pages.live = 1;
      renderLiveView();
    });

    var filtered = state.filters.live === ALL_GROUP_TOKEN
      ? state.data.live
      : state.data.live.filter(function (c) { return c.group === state.filters.live; });

    var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE_LIVE));
    if (state.pages.live > totalPages) state.pages.live = totalPages;
    var start = (state.pages.live - 1) * PAGE_SIZE_LIVE;
    var slice = filtered.slice(start, start + PAGE_SIZE_LIVE);

    $('livePageInfo').textContent = state.pages.live + ' / ' + totalPages;
    $('liveSubtitle').textContent = t('common.channelsCount', { count: filtered.length });

    var listEl = $('liveChannelList');
    listEl.innerHTML = '';

    if (!slice.length) {
      listEl.innerHTML = '<div class="empty-state">' + escapeHtml(t('live.empty')) + '</div>';
      return;
    }

    slice.forEach(function (ch, idx) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'channel-row focusable' + (state.selectedLiveItem && state.selectedLiveItem.id === ch.id ? ' is-playing' : '');
      var isFav = global.AppStorage && global.AppStorage.isFavorite(ch.id);
      btn.innerHTML =
        '<div class="channel-row__left">' +
          '<span class="channel-row__num">' + (start + idx + 1) + '</span>' +
          (ch.logo ? '<img class="channel-row__logo" src="' + escapeHtml(ch.logo) + '" alt="" onerror="this.style.display=\'none\'" />' : '') +
          '<div class="channel-row__meta">' +
            '<div class="channel-row__name">' + escapeHtml(ch.name) + '</div>' +
            '<div class="channel-row__group">' + escapeHtml(ch.group || t('nav.live')) + '</div>' +
          '</div>' +
        '</div>' +
        '<div class="channel-row__badges">' +
          (isFav ? '<span class="tag tag--accent">★</span>' : '') +
          (ch.quality ? '<span class="tag">' + escapeHtml(ch.quality) + '</span>' : '') +
        '</div>';

      btn.addEventListener('focus', function () {
        renderLivePreview(ch);
      });
      btn.addEventListener('click', function () {
        if (state.previewPlayingId === ch.id) {
          playItem(ch);
          return;
        }
        renderLivePreview(ch);
        state.previewPlayingId = ch.id;
        if (global.AppPlayer) {
          global.AppPlayer.playPreview(ch);
        }
        var rows = listEl.querySelectorAll('.channel-row');
        for (var r = 0; r < rows.length; r++) rows[r].classList.remove('is-playing');
        btn.classList.add('is-playing');
      });
      listEl.appendChild(btn);
    });
  }

  function renderLivePreview(ch) {
    state.selectedLiveItem = ch || null;
    if (!ch) {
      $('previewTitle').textContent = t('live.noChannel');
      $('previewSub').textContent = t('live.previewSub');
      $('btnPreviewFav').textContent = t('live.addFavorite');
      return;
    }
    $('previewTitle').textContent = ch.name;
    $('previewSub').textContent = (ch.group || t('nav.live')) + (ch.quality ? ' • ' + ch.quality : '');
    var isFav = global.AppStorage && global.AppStorage.isFavorite(ch.id);
    $('btnPreviewFav').textContent = isFav ? t('live.removeFavorite') : t('live.addFavorite');
  }

  function createMediaCard(item, subtitleText, onClick, mediaType) {
    var card = document.createElement('button');
    card.type = 'button';
    card.className = 'media-card focusable';
    var poster = item.poster || item.logo || '';
    var ratingHtml = item.rating ? '<span class="media-card__rating">★ ' + escapeHtml(item.rating) + '</span>' : '';
    card.innerHTML =
      '<div class="media-card__poster">' +
        (poster ? '<img src="' + escapeHtml(poster) + '" alt="" onerror="this.remove()" />' : '<span class="media-card__fallback">🎬</span>') +
        ratingHtml +
        (item.quality ? '<span class="media-card__quality">' + escapeHtml(item.quality) + '</span>' : '') +
      '</div>' +
      '<div class="media-card__body">' +
        '<div class="media-card__title">' + escapeHtml(item.name) + '</div>' +
        '<div class="media-card__meta">' + escapeHtml(subtitleText) + '</div>' +
      '</div>';
    card.addEventListener('click', onClick);

    // Optional lazy TMDB enrichment if API key is configured
    if (!poster && mediaType && global.XtreamClient && global.AppStorage) {
      var apiKey = global.AppStorage.getTmdbApiKey();
      if (apiKey) {
        global.XtreamClient.fetchTmdbMetadata(item.name, item.year, mediaType, apiKey).then(function (meta) {
          if (!meta || !card.isConnected) return;
          if (meta.poster) item.poster = meta.poster;
          if (meta.rating) item.rating = meta.rating;
          if (meta.plot) item.plot = meta.plot;
          if (meta.year) item.year = meta.year;
          var posterWrap = card.querySelector('.media-card__poster');
          if (posterWrap && meta.poster) {
            var fb = posterWrap.querySelector('.media-card__fallback');
            if (fb) fb.remove();
            var img = document.createElement('img');
            img.src = meta.poster;
            img.alt = '';
            img.onerror = function () { img.remove(); };
            posterWrap.insertBefore(img, posterWrap.firstChild);
          }
          if (posterWrap && meta.rating && !posterWrap.querySelector('.media-card__rating')) {
            var rb = document.createElement('span');
            rb.className = 'media-card__rating';
            rb.textContent = '★ ' + meta.rating;
            posterWrap.appendChild(rb);
          }
        }).catch(function () {});
      }
    }
    return card;
  }

  function renderMoviesView() {
    renderGroupChips($('moviesGroupStrip'), state.data.groups.movies, state.filters.movies, function (grp) {
      state.filters.movies = grp;
      state.pages.movies = 1;
      renderMoviesView();
    });

    var filtered = state.filters.movies === ALL_GROUP_TOKEN
      ? state.data.movies
      : state.data.movies.filter(function (m) { return m.group === state.filters.movies; });

    var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE_GRID));
    if (state.pages.movies > totalPages) state.pages.movies = totalPages;
    var start = (state.pages.movies - 1) * PAGE_SIZE_GRID;
    var slice = filtered.slice(start, start + PAGE_SIZE_GRID);

    $('moviesPageInfo').textContent = state.pages.movies + ' / ' + totalPages;
    $('moviesSubtitle').textContent = t('common.moviesCount', { count: filtered.length });

    var grid = $('moviesGrid');
    grid.innerHTML = '';
    if (!slice.length) {
      grid.innerHTML = '<div class="empty-state">' + escapeHtml(t('movies.empty')) + '</div>';
      return;
    }
    slice.forEach(function (m) {
      grid.appendChild(createMediaCard(m, m.group || t('nav.movies'), function () { playItem(m); }, 'movie'));
    });
  }

  function renderSeriesView() {
    renderGroupChips($('seriesGroupStrip'), state.data.groups.series, state.filters.series, function (grp) {
      state.filters.series = grp;
      state.pages.series = 1;
      renderSeriesView();
    });

    var filtered = state.filters.series === ALL_GROUP_TOKEN
      ? state.data.seriesGroups
      : state.data.seriesGroups.filter(function (s) { return s.group === state.filters.series; });

    var totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE_GRID));
    if (state.pages.series > totalPages) state.pages.series = totalPages;
    var start = (state.pages.series - 1) * PAGE_SIZE_GRID;
    var slice = filtered.slice(start, start + PAGE_SIZE_GRID);

    $('seriesPageInfo').textContent = state.pages.series + ' / ' + totalPages;
    $('seriesSubtitle').textContent = t('common.seriesCount', { count: filtered.length });

    var grid = $('seriesGrid');
    grid.innerHTML = '';
    if (!slice.length) {
      grid.innerHTML = '<div class="empty-state">' + escapeHtml(t('series.empty')) + '</div>';
      return;
    }
    slice.forEach(function (sg) {
      var epCount = sg.episodeCount || (sg.seasonList ? sg.seasonList.reduce(function (acc, s) { return acc + s.episodes.length; }, 0) : 0);
      var subText = epCount ? t('common.episodesCount', { count: epCount }) : (sg.group || t('nav.series'));
      grid.appendChild(createMediaCard(sg, subText, function () {
        openSeriesModal(sg);
      }, 'tv'));
    });
  }

  function renderFavoritesView() {
    var favs = global.AppStorage ? global.AppStorage.getFavorites() : [];
    var grid = $('favoritesGrid');
    grid.innerHTML = '';
    if (!favs.length) {
      grid.innerHTML = '<div class="empty-state">' + escapeHtml(t('favorites.empty')) + '</div>';
      return;
    }
    favs.forEach(function (item) {
      grid.appendChild(createMediaCard(item, item.group || item.category || t('nav.favorites'), function () {
        playItem(item);
      }));
    });
  }

  function renderSearchResults(query) {
    var locale = (global.AppI18n && global.AppI18n.getVoiceLocale()) || 'en-US';
    var q = String(query || '').trim().toLocaleLowerCase(locale);
    var grid = $('searchGrid');
    grid.innerHTML = '';
    if (!q) {
      grid.innerHTML = '<div class="empty-state">' + escapeHtml(t('search.empty')) + '</div>';
      return;
    }

    var pool = [].concat(state.data.live, state.data.movies, state.data.series);
    var matches = [];
    for (var i = 0; i < pool.length && matches.length < 100; i++) {
      var item = pool[i];
      if ((item.name && item.name.toLocaleLowerCase(locale).indexOf(q) !== -1) ||
          (item.group && item.group.toLocaleLowerCase(locale).indexOf(q) !== -1)) {
        matches.push(item);
      }
    }

    if (!matches.length) {
      grid.innerHTML = '<div class="empty-state">' + escapeHtml(t('search.noResults', { query: query })) + '</div>';
      return;
    }

    matches.forEach(function (item) {
      grid.appendChild(createMediaCard(item, item.group || item.category || '', function () {
        playItem(item);
      }));
    });
  }

  // --- Modals (Series Episodes / Update QR) ---
  function openModal(title, renderFn) {
    $('modalTitle').textContent = title;
    var body = $('modalBody');
    body.innerHTML = '';
    renderFn(body);
    var bd = $('appModalBackdrop');
    bd.classList.remove('hidden');
    bd.setAttribute('aria-hidden', 'false');
    if (state.dpad) {
      state.dpad.setScope('#appModalBackdrop');
      state.dpad.focusFirst('#appModalBackdrop');
    }
  }

  function closeModal() {
    var bd = $('appModalBackdrop');
    if (bd.classList.contains('hidden')) return;
    bd.classList.add('hidden');
    bd.setAttribute('aria-hidden', 'true');
    if (state.dpad) {
      state.dpad.setScope(null);
      state.dpad.focusFirst('.stage .view:not(.hidden)');
    }
  }

  function getSeriesSeasonsList(sg) {
    if (sg.seasonList && sg.seasonList.length) return sg.seasonList;
    var seasonKeys = Object.keys(sg.seasons || {}).sort(function (a, b) { return Number(a) - Number(b); });
    return seasonKeys.map(function (k) {
      return { season: Number(k) || 1, episodes: sg.seasons[k] || [] };
    });
  }

  function renderSeriesModalBody(body, sg, activeSeasonNum) {
    body.innerHTML = '';
    var poster = sg.poster || sg.logo || '';
    var hero = document.createElement('div');
    hero.className = 'series-hero';
    hero.innerHTML =
      (poster ? '<img class="series-hero__poster" src="' + escapeHtml(poster) + '" alt="" onerror="this.remove()" />' : '') +
      '<div class="series-hero__meta">' +
        '<div class="row-wrap">' +
          (sg.rating ? '<span class="tag tag--accent">' + escapeHtml(t('series.ratingLabel')) + ': ★ ' + escapeHtml(sg.rating) + '</span>' : '') +
          (sg.year ? '<span class="tag">' + escapeHtml(sg.year) + '</span>' : '') +
          (sg.group ? '<span class="tag">' + escapeHtml(sg.group) + '</span>' : '') +
        '</div>' +
        '<p class="series-hero__plot">' + escapeHtml(sg.plot || t('series.noPlot')) + '</p>' +
      '</div>';
    body.appendChild(hero);

    var seasonsList = getSeriesSeasonsList(sg);
    if (!seasonsList.length) {
      var empty = document.createElement('div');
      empty.className = 'view-subtitle';
      empty.textContent = t('series.empty');
      body.appendChild(empty);
      return;
    }

    var selectedSeason = activeSeasonNum || seasonsList[0].season;
    var tabs = document.createElement('div');
    tabs.className = 'season-tabs';
    seasonsList.forEach(function (sObj) {
      var tab = document.createElement('button');
      tab.type = 'button';
      tab.className = 'btn btn--sm focusable' + (sObj.season === selectedSeason ? ' btn--primary' : '');
      tab.textContent = t('series.seasonLabel', { num: sObj.season });
      tab.addEventListener('click', function () {
        renderSeriesModalBody(body, sg, sObj.season);
        if (state.dpad) state.dpad.focusFirst('#appModalBackdrop');
      });
      tabs.appendChild(tab);
    });
    body.appendChild(tabs);

    var currentSeasonObj = seasonsList.find(function (sObj) { return sObj.season === selectedSeason; }) || seasonsList[0];
    (currentSeasonObj.episodes || []).forEach(function (ep) {
      var row = document.createElement('button');
      row.type = 'button';
      row.className = 'channel-row focusable';
      row.innerHTML =
        '<div class="channel-row__left">' +
          '<span class="channel-row__num">' + escapeHtml(t('series.episodeLabel', { num: ep.episode || '?' })) + '</span>' +
          '<div class="channel-row__meta"><div class="channel-row__name">' + escapeHtml(ep.name) + '</div></div>' +
        '</div>' +
        (ep.quality ? '<span class="tag">' + escapeHtml(ep.quality) + '</span>' : '');
      row.addEventListener('click', function () {
        closeModal();
        playItem(ep, sg);
      });
      body.appendChild(row);
    });
  }

  function openSeriesModal(sg) {
    openModal(sg.name, function (body) {
      var seasonsList = getSeriesSeasonsList(sg);
      if (sg.seriesId && sg.xtream && !seasonsList.length && global.XtreamClient) {
        body.innerHTML = '<div class="view-subtitle">' + escapeHtml(t('series.loadingInfo')) + '</div>';
        global.XtreamClient.fetchSeriesInfo(sg.xtream.server, sg.xtream.username, sg.xtream.password, sg.seriesId)
          .then(function (info) {
            if (info) {
              if (info.poster) sg.poster = info.poster;
              if (info.rating) sg.rating = info.rating;
              if (info.plot) sg.plot = info.plot;
              if (info.year) sg.year = info.year;
              if (info.seasons && info.seasons.length) {
                sg.seasonList = info.seasons;
                sg.seasons = {};
                sg.episodeCount = 0;
                info.seasons.forEach(function (sObj) {
                  sg.seasons[sObj.season] = sObj.episodes;
                  sg.episodeCount += sObj.episodes.length;
                });
              }
            }
            if (body.isConnected) {
              renderSeriesModalBody(body, sg);
              if (state.dpad) state.dpad.focusFirst('#appModalBackdrop');
            }
          })
          .catch(function () {
            if (body.isConnected) renderSeriesModalBody(body, sg);
          });
        return;
      }
      renderSeriesModalBody(body, sg);
    });
  }

  function openQrModal(title, url, note) {
    openModal(title, function (body) {
      var wrap = document.createElement('div');
      wrap.className = 'qr-box';
      wrap.innerHTML =
        '<div class="qr-box__frame" id="modalQrFrame"></div>' +
        '<div class="qr-box__caption">' + escapeHtml(url) + '</div>' +
        (note ? '<p class="settings-card__desc">' + escapeHtml(note) + '</p>' : '');
      body.appendChild(wrap);
      if (global.AppQR) {
        global.AppQR.renderToElement($('modalQrFrame'), url, { size: 220 });
      }
    });
  }

  // --- Playback ---
  function playItem(item, seriesContext) {
    if (!item || !global.AppPlayer) return;
    state.activeSeriesContext = seriesContext
      ? { seriesGroup: seriesContext, currentEpisode: item }
      : null;
    $('osdTitle').textContent = item.name || 'Stream';
    $('osdSub').textContent = (item.group || item.category || 'IPTV') + (item.quality ? ' • ' + item.quality : '');
    if (global.AppStorage) {
      global.AppStorage.addRecentChannel(item);
      var isFav = global.AppStorage.isFavorite(item.id);
      $('btnOsdFav').textContent = isFav ? t('live.removeFavorite') : t('live.addFavorite');
    }
    global.AppPlayer.play(item);
    if (state.dpad) {
      state.dpad.setScope('#playerOverlay');
      state.dpad.focus($('btnOsdPlayPause'));
    }
  }

  function closePlayer() {
    if (!global.AppPlayer || !global.AppPlayer.isOpen()) return;
    global.AppPlayer.stop(false);
    if (state.dpad) {
      state.dpad.setScope(null);
      state.dpad.focusFirst('.stage .view:not(.hidden)');
    }
  }

  function stepLiveChannel(delta) {
    if (!state.data.live.length) return;
    var cur = global.AppPlayer && global.AppPlayer.currentItem ? global.AppPlayer.currentItem : state.selectedLiveItem;
    var idx = -1;
    if (cur) {
      for (var i = 0; i < state.data.live.length; i++) {
        if (state.data.live[i].id === cur.id) { idx = i; break; }
      }
    }
    var nextIdx = (idx + delta + state.data.live.length) % state.data.live.length;
    var nextCh = state.data.live[nextIdx];
    renderLivePreview(nextCh);
    if (global.AppPlayer && global.AppPlayer.isOpen()) {
      playItem(nextCh);
    }
  }

  function toggleFavoriteCurrent(item) {
    if (!item || !global.AppStorage) return;
    global.AppStorage.toggleFavorite(item);
    updateCounts();
    renderLivePreview(state.selectedLiveItem);
    if (global.AppPlayer && global.AppPlayer.currentItem && global.AppPlayer.currentItem.id === item.id) {
      var isFav = global.AppStorage.isFavorite(item.id);
      $('btnOsdFav').textContent = isFav ? t('live.removeFavorite') : t('live.addFavorite');
    }
    if (state.view === 'live') renderLiveView();
    else if (state.view === 'favorites') renderFavoritesView();
  }

  // --- Network Guard Banner ---
  function bindNetworkGuard() {
    if (!global.NetworkGuard) return;
    var banner = $('networkBanner');
    var textEl = $('networkBannerText');
    var hideTimer = null;

    global.NetworkGuard.setReconnectHandler(function () {
      if (global.AppPlayer && global.AppPlayer.isOpen()) {
        global.AppPlayer.reconnectCurrent();
      }
    });

    global.NetworkGuard.onStateChange(function (ev) {
      if (hideTimer) { clearTimeout(hideTimer); hideTimer = null; }
      banner.classList.remove('is-offline', 'is-reconnecting', 'is-connected');

      if (ev.state === 'offline') {
        banner.classList.remove('hidden');
        banner.classList.add('is-offline');
        textEl.textContent = t('banner.networkOffline');
      } else if (ev.state === 'reconnecting') {
        banner.classList.remove('hidden');
        banner.classList.add('is-reconnecting');
        textEl.textContent = t('banner.networkReconnecting');
      } else if (ev.state === 'connected') {
        banner.classList.add('is-connected');
        textEl.textContent = t('banner.networkRestored');
        hideTimer = setTimeout(function () {
          banner.classList.add('hidden');
        }, 2000);
      } else {
        banner.classList.add('hidden');
      }
    });
  }

  // --- GitHub Updater ---
  async function runUpdateCheck(silent) {
    if (!global.AppUpdater) return;
    var statusText = $('updateStatusText');
    var notesEl = $('updateReleaseNotes');
    if (!silent && statusText) statusText.textContent = t('settings.updateChecking');

    var res = silent
      ? await global.AppUpdater.checkSilently()
      : await global.AppUpdater.checkForUpdates({ force: true });

    state.lastUpdateResult = res;
    if (!res || !res.ok) {
      if (!silent && statusText) {
        statusText.textContent = t('settings.updateError', { message: (res && res.error) || 'Network error' });
      }
      return;
    }

    if (res.hasUpdate) {
      $('updateBannerText').textContent = t('banner.updateAvailable', { version: res.latestVersion });
      $('updateBanner').classList.remove('hidden');
      if (statusText) {
        statusText.textContent = t('settings.updateFound', {
          latest: res.latestVersion,
          current: res.currentVersion
        }) + ' ' + t('settings.updateSideloadHint');
      }
      if (notesEl && res.releaseNotes) {
        notesEl.textContent = res.releaseNotes;
        notesEl.classList.remove('hidden');
      }
    } else if (!silent && statusText) {
      statusText.textContent = t('settings.updateUpToDate', { version: res.currentVersion });
    }
  }

  // --- Voice Search ---
  function startVoiceSearch() {
    var statusEl = $('voiceStatus');
    if (!global.TizenBridge) return;
    var voiceLocale = (global.AppI18n && global.AppI18n.getVoiceLocale()) || 'en-US';
    statusEl.textContent = t('search.listening', { lang: voiceLocale });
    global.TizenBridge.startVoiceSearch({
      lang: voiceLocale,
      onStart: function () {
        statusEl.textContent = t('search.listening', { lang: voiceLocale });
      },
      onResult: function (transcript) {
        statusEl.textContent = t('search.voiceResult', { text: transcript });
        $('searchInput').value = transcript;
        renderSearchResults(transcript);
      },
      onError: function (err) {
        statusEl.textContent = err === 'unsupported'
          ? t('search.voiceUnsupported')
          : t('search.voiceError', { message: err || 'Error' });
      },
      onEnd: function () {}
    });
  }

  // --- Developer QR ---
  function initDeveloperQr() {
    var links = document.querySelectorAll('#devLinksList .dev-link-btn');
    function selectLink(btn) {
      for (var i = 0; i < links.length; i++) links[i].classList.remove('is-active');
      btn.classList.add('is-active');
      var url = btn.getAttribute('data-qr-url');
      var label = btn.getAttribute('data-qr-label');
      $('devQrCaption').textContent = label || url;
      if (global.AppQR) {
        global.AppQR.renderToElement($('devQrFrame'), url, { size: 176 });
      }
    }
    for (var i = 0; i < links.length; i++) {
      (function (btn) {
        btn.addEventListener('focus', function () { selectLink(btn); });
        btn.addEventListener('click', function () { selectLink(btn); });
      })(links[i]);
    }
    if (links[0]) selectLink(links[0]);
  }

  // --- Event Binding ---
  function bindEvents() {
    var navBtns = document.querySelectorAll('.sidebar .nav-btn');
    for (var i = 0; i < navBtns.length; i++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          switchView(btn.getAttribute('data-view'));
        });
      })(navBtns[i]);
    }

    $('btnTopSettings').addEventListener('click', function () { switchView('settings'); });
    $('btnLivePrevPage').addEventListener('click', function () { if (state.pages.live > 1) { state.pages.live--; renderLiveView(); } });
    $('btnLiveNextPage').addEventListener('click', function () { state.pages.live++; renderLiveView(); });
    $('btnMoviesPrevPage').addEventListener('click', function () { if (state.pages.movies > 1) { state.pages.movies--; renderMoviesView(); } });
    $('btnMoviesNextPage').addEventListener('click', function () { state.pages.movies++; renderMoviesView(); });
    $('btnSeriesPrevPage').addEventListener('click', function () { if (state.pages.series > 1) { state.pages.series--; renderSeriesView(); } });
    $('btnSeriesNextPage').addEventListener('click', function () { state.pages.series++; renderSeriesView(); });

    $('btnPreviewPlay').addEventListener('click', function () {
      if (state.selectedLiveItem) playItem(state.selectedLiveItem);
    });
    $('btnPreviewFav').addEventListener('click', function () {
      if (state.selectedLiveItem) toggleFavoriteCurrent(state.selectedLiveItem);
    });

    $('searchInput').addEventListener('input', function (e) {
      renderSearchResults(e.target.value);
    });
    $('btnVoiceSearch').addEventListener('click', startVoiceSearch);
    $('btnClearSearch').addEventListener('click', function () {
      $('searchInput').value = '';
      $('voiceStatus').textContent = '';
      renderSearchResults('');
    });

    $('btnLoadM3uUrl').addEventListener('click', function () {
      loadM3uFromUrl($('m3uUrlInput').value);
    });
    $('btnUploadM3uFile').addEventListener('click', function () {
      $('m3uFileInput').click();
    });
    $('m3uFileInput').addEventListener('change', function (e) {
      var file = e.target.files && e.target.files[0];
      if (!file) return;
      var reader = new FileReader();
      reader.onload = function () {
        ingestM3uText(file.name, '', String(reader.result || ''));
      };
      reader.readAsText(file);
    });
    $('btnLoadSampleM3u').addEventListener('click', function () {
      ingestM3uText('Sample List', '', SAMPLE_M3U);
    });
    $('btnConnectXtream').addEventListener('click', function () {
      connectXtream($('xtreamServerInput').value, $('xtreamUserInput').value, $('xtreamPassInput').value);
    });
    $('btnSaveTmdbKey').addEventListener('click', function () {
      if (global.AppStorage && typeof global.AppStorage.setTmdbApiKey === 'function') {
        global.AppStorage.setTmdbApiKey($('tmdbApiKeyInput').value.trim());
        showToast(t('settings.tmdbSaved'));
      }
    });

    var langBtns = document.querySelectorAll('#languageSelectorRow .lang-opt');
    for (var l = 0; l < langBtns.length; l++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          applyLanguagePreference(btn.getAttribute('data-lang-pref'));
        });
      })(langBtns[l]);
    }

    var themeBtns = document.querySelectorAll('#themeGrid .theme-btn');
    for (var th = 0; th < themeBtns.length; th++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          applyTheme(btn.getAttribute('data-theme-id'));
        });
      })(themeBtns[th]);
    }

    var sleepBtns = document.querySelectorAll('.sleep-opt');
    for (var s = 0; s < sleepBtns.length; s++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          setSleepTimerMinutes(Number(btn.getAttribute('data-minutes')));
        });
      })(sleepBtns[s]);
    }
    $('btnCancelSleep').addEventListener('click', cancelSleepTimer);
    $('btnWakeFromSleep').addEventListener('click', wakeFromSleepOverlay);

    var expModes = document.querySelectorAll('.exp-mode');
    for (var em = 0; em < expModes.length; em++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          updateExperimental({ pictureMode: btn.getAttribute('data-mode') });
        });
      })(expModes[em]);
    }
    var expDecs = document.querySelectorAll('.exp-decoder');
    for (var ed = 0; ed < expDecs.length; ed++) {
      (function (btn) {
        btn.addEventListener('click', function () {
          updateExperimental({ decoder: btn.getAttribute('data-decoder') });
        });
      })(expDecs[ed]);
    }
    $('btnBrightnessDown').addEventListener('click', function () {
      var cur = global.AppStorage.getExperimentalSettings().brightness;
      updateExperimental({ brightness: Math.max(50, cur - 10) });
    });
    $('btnBrightnessUp').addEventListener('click', function () {
      var cur = global.AppStorage.getExperimentalSettings().brightness;
      updateExperimental({ brightness: Math.min(150, cur + 10) });
    });
    $('btnContrastDown').addEventListener('click', function () {
      var cur = global.AppStorage.getExperimentalSettings().contrast;
      updateExperimental({ contrast: Math.max(50, cur - 10) });
    });
    $('btnContrastUp').addEventListener('click', function () {
      var cur = global.AppStorage.getExperimentalSettings().contrast;
      updateExperimental({ contrast: Math.min(150, cur + 10) });
    });

    $('btnCheckUpdates').addEventListener('click', function () { runUpdateCheck(false); });
    $('btnShowUpdateQr').addEventListener('click', function () {
      var url = (state.lastUpdateResult && (state.lastUpdateResult.wgtUrl || state.lastUpdateResult.releaseUrl)) ||
        'https://github.com/serhanco/IpTvPlayerTizen/releases/latest';
      openQrModal(t('qr.modalTitle'), url, t('settings.updateSideloadHint'));
    });
    $('btnUpdateOpenSettings').addEventListener('click', function () {
      $('updateBanner').classList.add('hidden');
      switchView('settings');
    });
    $('btnUpdateDismiss').addEventListener('click', function () {
      $('updateBanner').classList.add('hidden');
    });
    $('btnNetworkRetry').addEventListener('click', function () {
      if (global.AppPlayer && global.AppPlayer.isOpen()) {
        global.AppPlayer.reconnectCurrent();
      }
    });

    $('btnModalClose').addEventListener('click', closeModal);
    $('btnOsdPrev').addEventListener('click', function () {
      global.AppPlayer.showOsd(true);
      stepLiveChannel(-1);
    });
    $('btnOsdNext').addEventListener('click', function () {
      global.AppPlayer.showOsd(true);
      stepLiveChannel(1);
    });
    $('btnOsdPlayPause').addEventListener('click', function () {
      global.AppPlayer.togglePlayPause();
    });
    $('btnOsdFav').addEventListener('click', function () {
      global.AppPlayer.showOsd(true);
      if (global.AppPlayer.currentItem) toggleFavoriteCurrent(global.AppPlayer.currentItem);
    });
    $('btnOsdSettings').addEventListener('click', function () {
      closePlayer();
      switchView('settings');
    });
    $('btnOsdClose').addEventListener('click', closePlayer);

    var previewBox = $('previewBox');
    if (previewBox) {
      previewBox.addEventListener('dblclick', function () {
        if (state.selectedLiveItem) playItem(state.selectedLiveItem);
      });
    }

    var playerOverlay = $('playerOverlay');
    if (playerOverlay) {
      playerOverlay.addEventListener('click', function (e) {
        if (e.target && e.target.closest && (e.target.closest('.osd-controls') || e.target.closest('button'))) {
          return;
        }
        if (global.AppPlayer && global.AppPlayer.isOpen()) {
          global.AppPlayer.toggleOsd();
        }
      });
      playerOverlay.addEventListener('dblclick', function (e) {
        if (e.target && e.target.closest && (e.target.closest('.osd-controls') || e.target.closest('button'))) {
          return;
        }
        if (global.AppPlayer && global.AppPlayer.isOpen()) {
          closePlayer();
        }
      });
    }
  }

  // --- Bootstrap ---
  async function init() {
    if (global.TizenBridge) {
      global.TizenBridge.registerKeys();
      var ver = global.TizenBridge.getAppVersion() || '1.0.0';
      $('navAppVersion').textContent = 'v' + ver;
      $('settingsCurrentVersion').textContent = 'v' + ver;
    }

    if (global.AppPlayer) {
      global.AppPlayer.init({
        overlayEl: $('playerOverlay'),
        videoEl: $('html5Video'),
        avplayEl: $('avplayObject'),
        osdEl: $('playerOsd'),
        statusEl: $('osdStatus'),
        previewVideoEl: $('previewVideo'),
        previewPlaceholderEl: $('previewPlaceholder'),
        onEnded: function () {
          if (state.activeSeriesContext && global.M3UParser && typeof global.M3UParser.getNextEpisode === 'function') {
            var nextEp = global.M3UParser.getNextEpisode(
              state.activeSeriesContext.seriesGroup,
              state.activeSeriesContext.currentEpisode
            );
            if (nextEp) {
              showToast(t('series.upNext', { title: nextEp.name }));
              playItem(nextEp, state.activeSeriesContext.seriesGroup);
              return;
            }
          }
          closePlayer();
        }
      });
    }

    if (global.AppStorage) {
      if (typeof global.AppStorage.getTmdbApiKey === 'function' && $('tmdbApiKeyInput')) {
        $('tmdbApiKeyInput').value = global.AppStorage.getTmdbApiKey() || '';
      }
      if (typeof global.AppStorage.getXtreamConfig === 'function') {
        var xcfg = global.AppStorage.getXtreamConfig();
        if (xcfg) {
          if ($('xtreamServerInput')) $('xtreamServerInput').value = xcfg.server || '';
          if ($('xtreamUserInput')) $('xtreamUserInput').value = xcfg.username || '';
          if ($('xtreamPassInput')) $('xtreamPassInput').value = xcfg.password || '';
        }
      }
    }

    startClock();
    applyTheme(global.AppStorage ? global.AppStorage.getTheme() : 'ocean');
    renderExperimentalUi();
    refreshLocalizedControls();
    if (global.AppStorage && global.AppStorage.getSleepTimer()) {
      startSleepTick();
    }
    initDeveloperQr();
    bindNetworkGuard();
    bindEvents();

    state.dpad = new global.DPadController({
      onBack: function () {
        if (!$('sleepDimOverlay').classList.contains('hidden')) {
          wakeFromSleepOverlay();
        } else if (!$('appModalBackdrop').classList.contains('hidden')) {
          closeModal();
        } else if (global.AppPlayer && global.AppPlayer.isOpen()) {
          closePlayer();
        } else if (state.view !== 'live') {
          switchView('live');
        }
      },
      onExit: function () {
        if (global.TizenBridge) global.TizenBridge.exitApp();
      },
      onChannelStep: function (delta) {
        stepLiveChannel(delta);
      },
      onMediaKey: function () {
        if (global.AppPlayer && global.AppPlayer.isOpen()) {
          global.AppPlayer.togglePlayPause();
        }
      },
      onInfo: function () {
        if (global.AppPlayer && global.AppPlayer.isOpen()) {
          global.AppPlayer.toggleOsd();
        }
      },
      onColorKey: function (color) {
        if (color === 'red') {
          var target = (global.AppPlayer && global.AppPlayer.isOpen() && global.AppPlayer.currentItem) || state.selectedLiveItem;
          if (target) toggleFavoriteCurrent(target);
        }
      }
    });
    state.dpad.init();

    // Load active playlist from IndexedDB or seed sample playlist
    var loaded = false;
    if (global.AppStorage) {
      var activeId = global.AppStorage.getActivePlaylistId();
      if (activeId) {
        var cached = await global.AppStorage.getPlaylistData(activeId);
        if (cached && cached.parsed) {
          var metas = global.AppStorage.getPlaylists();
          var meta = metas.find(function (m) { return m.id === activeId; }) || { id: activeId, name: 'Saved Playlist' };
          applyParsedPlaylist(meta, cached.parsed);
          loaded = true;
        }
      }
    }
    if (!loaded) {
      await ingestM3uText('Sample List', '', SAMPLE_M3U);
    }

    state.dpad.focusFirst('.sidebar');
    runUpdateCheck(true);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
