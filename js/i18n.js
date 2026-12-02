(function (root) {
  'use strict';

  var dictionaries = {
    en: {
      // App & Topbar
      'app.title': 'Alfa IPTV',
      'topbar.noPlaylist': 'No Playlist',
      'topbar.settings': 'Settings',
      'topbar.sleepLabel': 'Sleep',

      // Banners
      'banner.networkChecking': 'Checking network connection...',
      'banner.networkOffline': 'No internet connection',
      'banner.networkReconnecting': 'Reconnecting...',
      'banner.networkReconnectingAttempt': 'Reconnecting... ({attempt}/{max})',
      'banner.networkRestored': 'Connection restored',
      'banner.retry': 'Retry',
      'banner.updateAvailable': 'New version available: v{version}',
      'banner.review': 'Review',
      'banner.dismiss': 'Dismiss',

      // Sidebar Navigation
      'nav.live': 'Live TV',
      'nav.movies': 'Movies',
      'nav.series': 'Series',
      'nav.favorites': 'Favorites',
      'nav.search': 'Search',
      'nav.settings': 'Settings',

      // Common Actions & Pager
      'common.prev': '◀ Prev',
      'common.next': 'Next ▶',
      'common.all': 'All',
      'common.ready': 'Ready',
      'common.off': 'Off',
      'common.close': 'Close',
      'common.cancel': 'Cancel',
      'common.save': 'Save',
      'common.delete': 'Delete',
      'common.channelsCount': '{count} channels',
      'common.moviesCount': '{count} movies',
      'common.seriesCount': '{count} series',
      'common.episodesCount': '{count} episodes',
      'common.season': 'Season {num}',

      // Live TV
      'live.title': 'Live TV',
      'live.subtitle': 'Select a channel to watch',
      'live.noChannel': 'No Channel Selected',
      'live.previewSub': 'Group and quality info',
      'live.watchFullscreen': 'Watch Fullscreen',
      'live.previewHint': 'Double-click or press Enter again for fullscreen',
      'live.addFavorite': 'Add to Favorites',
      'live.removeFavorite': 'Remove from Favorites',
      'live.empty': 'No channels found. Load an M3U playlist in Settings.',

      // Movies & Series & Favorites
      'movies.title': 'Movies',
      'movies.subtitle': 'Movie archive from M3U playlist',
      'movies.empty': 'No movies found in this playlist.',
      'series.title': 'Series',
      'series.subtitle': 'Series grouped by season and episode',
      'series.empty': 'No series found in this playlist.',
      'series.selectEpisode': 'Select Episode',
      'series.seasonLabel': 'Season {num}',
      'series.episodeLabel': 'Episode {num}',
      'series.upNext': 'Up Next: {title}',
      'series.ratingLabel': 'Rating: {rating}',
      'series.noPlot': 'No synopsis available.',
      'series.loadingInfo': 'Loading episodes...',
      'favorites.title': 'Favorites',
      'favorites.subtitle': 'Your favorite channels, movies, and series',
      'favorites.empty': 'No favorites added yet.',

      // Search & Voice
      'search.title': 'Search',
      'search.subtitle': 'Search across Live TV, Movies, and Series',
      'search.placeholder': 'e.g. beIN Sports, News, Hacks...',
      'search.voiceBtn': '🎙️ Voice Search (EN)',
      'search.clear': 'Clear',
      'search.listening': 'Listening... Speak now ({lang})',
      'search.voiceResult': 'Heard: "{text}"',
      'search.voiceUnsupported': 'Voice search is not supported on this device. Use the on-screen keyboard.',
      'search.voiceError': 'Voice search error: {message}',
      'search.empty': 'Type a query or use Voice Search.',
      'search.noResults': 'No results found for "{query}".',

      // Player & OSD
      'player.loading': 'Loading stream...',
      'player.playing': 'Playing',
      'player.paused': 'Paused',
      'player.back': 'Back',
      'player.prevChannel': 'Prev Ch',
      'player.nextChannel': 'Next Ch',
      'player.playPause': 'Play / Pause',
      'player.sleepOverlayTitle': 'Sleep Timer Active',
      'player.sleepOverlaySub': 'Press any remote button to wake screen',

      // Settings: Language
      'settings.title': 'Settings',
      'settings.subtitle': 'Playlist, theme, sleep timer, and system settings',
      'settings.languageTitle': 'Language / Dil',
      'settings.languageDesc': 'Choose interface & voice search language (Auto detects TV system language).',
      'settings.langAuto': 'Auto (System)',
      'settings.langEn': 'English',
      'settings.langTr': 'Türkçe',

      // Settings: Playlist
      'settings.playlistTitle': 'Playlist Management (M3U)',
      'settings.playlistDesc': 'Load a playlist via URL, local M3U file, or built-in sample.',
      'settings.m3uPlaceholder': 'https://example.com/playlist.m3u',
      'settings.loadUrl': 'Load URL',
      'settings.uploadFile': 'Choose File',
      'settings.loadSample': 'Sample List',
      'settings.qrMobileUrl': 'Mobile URL QR',
      'settings.parsing': 'Parsing... {percent}% ({count})',
      'settings.parsedOk': '{total} items loaded',
      'settings.playlistError': 'Failed to load playlist: {message}',
      'settings.xtreamTitle': 'Xtream Codes Login',
      'settings.xtreamServer': 'Server URL (e.g. http://host:8080)',
      'settings.xtreamUsername': 'Username',
      'settings.xtreamPassword': 'Password',
      'settings.connectXtream': 'Connect Xtream',
      'settings.xtreamConnecting': 'Connecting to Xtream API...',
      'settings.xtreamDetected': 'Xtream credentials detected from M3U URL',
      'settings.tmdbApiKey': 'TMDB API Key (Optional)',
      'settings.tmdbPlaceholder': 'Enter TMDB v3 API key for posters & ratings',
      'settings.tmdbSaved': 'TMDB API key saved',

      // Settings: Theme
      'settings.themeTitle': 'Theme / Color Palette',
      'settings.themeDesc': 'OLED-friendly dark accent palettes.',
      'theme.ocean': 'Ocean',
      'theme.emerald': 'Emerald',
      'theme.sunset': 'Sunset',
      'theme.amethyst': 'Amethyst',
      'theme.ruby': 'Ruby',
      'theme.silver': 'Silver',

      // Settings: Sleep Timer
      'settings.sleepTitle': 'Sleep Timer',
      'settings.sleepDesc': 'Automatically pauses playback and dims/sleeps TV screen when timer expires.',
      'settings.sleepMin': '{min} min',
      'settings.sleepCancel': 'Cancel',
      'settings.sleepActive': 'Active ({time})',
      'settings.sleepSetToast': 'Sleep timer set for {min} min',
      'settings.sleepCancelledToast': 'Sleep timer cancelled',
      'settings.sleepExpiredToast': 'Sleep timer expired',

      // Settings: Experimental
      'settings.expTitle': 'Experimental',
      'settings.expNote': 'Behavior may vary depending on TV firmware.',
      'settings.expPictureMode': 'Picture Mode',
      'settings.expModeStandard': 'Standard',
      'settings.expModeVivid': 'Vivid',
      'settings.expModeCinema': 'Cinema',
      'settings.expModeSports': 'Sports',
      'settings.expBrightness': 'Brightness',
      'settings.expContrast': 'Contrast',
      'settings.expDecoder': 'Video Decoder',
      'settings.expDecoderAuto': 'Auto',
      'settings.expDecoderAvplay': 'Tizen AVPlay',
      'settings.expDecoderHtml5': 'HTML5 Video',

      // Settings: Updates
      'settings.updateTitle': 'Software Update',
      'settings.updateDesc': 'Check GitHub Releases for newer .wgt packages.',
      'settings.updateCheckBtn': 'Check for Updates',
      'settings.updateQrBtn': 'Show Release QR',
      'settings.updateChecking': 'Checking GitHub Releases...',
      'settings.updateUpToDate': 'You are on the latest version (v{version}).',
      'settings.updateFound': 'New version v{latest} available (current v{current}).',
      'settings.updateError': 'Update check failed: {message}',
      'settings.updateSideloadHint': 'Scan QR on your phone or download .wgt from GitHub Releases to sideload via USB/Tizen Studio.',

      // Settings: Developer & Contact
      'settings.devTitle': 'Developer & Contact',
      'settings.devDesc': 'Select any link to open or scan its QR code with your phone.',
      'settings.devName': 'Serhan Demirel',
      'settings.devWeb': 'Website',
      'settings.devEmail': 'Email',
      'settings.devInstagram': 'Instagram',
      'settings.devGithub': 'GitHub',
      'settings.devLinkedin': 'LinkedIn',
      'qr.modalTitle': 'Scan with Phone',
      'qr.modalClose': 'Close'
    },

    tr: {
      // App & Topbar
      'app.title': 'Alfa IPTV',
      'topbar.noPlaylist': 'Liste Yok',
      'topbar.settings': 'Ayarlar',
      'topbar.sleepLabel': 'Uyku',

      // Banners
      'banner.networkChecking': 'Ağ bağlantısı kontrol ediliyor...',
      'banner.networkOffline': 'İnternet bağlantısı yok',
      'banner.networkReconnecting': 'Yeniden bağlanıyor...',
      'banner.networkReconnectingAttempt': 'Yeniden bağlanıyor... ({attempt}/{max})',
      'banner.networkRestored': 'Bağlantı yeniden kuruldu',
      'banner.retry': 'Yeniden Dene',
      'banner.updateAvailable': 'Yeni sürüm mevcut: v{version}',
      'banner.review': 'İncele',
      'banner.dismiss': 'Kapat',

      // Sidebar Navigation
      'nav.live': 'Canlı TV',
      'nav.movies': 'Filmler',
      'nav.series': 'Diziler',
      'nav.favorites': 'Favoriler',
      'nav.search': 'Arama',
      'nav.settings': 'Ayarlar',

      // Common Actions & Pager
      'common.prev': '◀ Önceki',
      'common.next': 'Sonraki ▶',
      'common.all': 'Tümü',
      'common.ready': 'Hazır',
      'common.off': 'Kapalı',
      'common.close': 'Kapat',
      'common.cancel': 'İptal Et',
      'common.save': 'Kaydet',
      'common.delete': 'Sil',
      'common.channelsCount': '{count} kanal',
      'common.moviesCount': '{count} film',
      'common.seriesCount': '{count} dizi',
      'common.episodesCount': '{count} bölüm',
      'common.season': '{num}. Sezon',

      // Live TV
      'live.title': 'Canlı TV',
      'live.subtitle': 'Yayın izlemek için bir kanal seçin',
      'live.noChannel': 'Kanal Seçilmedi',
      'live.previewSub': 'Grup ve kalite bilgisi',
      'live.watchFullscreen': 'Tam Ekran İzle',
      'live.previewHint': 'Tam ekran için çift tıklayın veya tekrar Enter tuşuna basın',
      'live.addFavorite': 'Favoriye Ekle',
      'live.removeFavorite': 'Favoriden Çıkar',
      'live.empty': 'Kanal bulunamadı. Ayarlardan bir M3U listesi yükleyin.',

      // Movies & Series & Favorites
      'movies.title': 'Filmler',
      'movies.subtitle': 'M3U içindeki film arşivi',
      'movies.empty': 'Bu listede film bulunamadı.',
      'series.title': 'Diziler',
      'series.subtitle': 'Sezon ve bölümlere göre gruplanmış diziler',
      'series.empty': 'Bu listede dizi bulunamadı.',
      'series.selectEpisode': 'Bölüm Seç',
      'series.seasonLabel': '{num}. Sezon',
      'series.episodeLabel': '{num}. Bölüm',
      'series.upNext': 'Sonraki Bölüm: {title}',
      'series.ratingLabel': 'Puan: {rating}',
      'series.noPlot': 'Özet bilgisi yok.',
      'series.loadingInfo': 'Bölümler yükleniyor...',
      'favorites.title': 'Favoriler',
      'favorites.subtitle': 'Favori kanallarınız, filmleriniz ve dizileriniz',
      'favorites.empty': 'Henüz favori eklenmedi.',

      // Search & Voice
      'search.title': 'Arama',
      'search.subtitle': 'Canlı TV, Film ve Dizilerde arayın',
      'search.placeholder': 'Örn: beIN Sports, Haber, Hacks...',
      'search.voiceBtn': '🎙️ Sesli Ara (TR)',
      'search.clear': 'Temizle',
      'search.listening': 'Dinleniyor... Konuşun ({lang})',
      'search.voiceResult': 'Algılanan: "{text}"',
      'search.voiceUnsupported': 'Sesli arama bu TV veya tarayıcıda desteklenmiyor. Ekran klavyesini kullanabilirsiniz.',
      'search.voiceError': 'Sesli arama hatası: {message}',
      'search.empty': 'Aramak için kelime yazın veya Sesli Arama kullanın.',
      'search.noResults': '"{query}" için sonuç bulunamadı.',

      // Player & OSD
      'player.loading': 'Yayın yükleniyor...',
      'player.playing': 'Oynatılıyor',
      'player.paused': 'Duraklatıldı',
      'player.back': 'Geri',
      'player.prevChannel': 'Önceki Kanal',
      'player.nextChannel': 'Sonraki Kanal',
      'player.playPause': 'Oynat / Duraklat',
      'player.sleepOverlayTitle': 'Uyku Zamanlayıcısı Aktif',
      'player.sleepOverlaySub': 'Ekranı uyandırmak için kumandadan bir tuşa basın',

      // Settings: Language
      'settings.title': 'Ayarlar',
      'settings.subtitle': 'Liste, tema, uyku zamanlayıcısı ve sistem ayarları',
      'settings.languageTitle': 'Dil / Language',
      'settings.languageDesc': 'Arayüz ve sesli arama dilini seçin (Otomatik, TV sistem dilini algılar).',
      'settings.langAuto': 'Otomatik (Sistem)',
      'settings.langEn': 'English',
      'settings.langTr': 'Türkçe',

      // Settings: Playlist
      'settings.playlistTitle': 'Liste Yönetimi (M3U)',
      'settings.playlistDesc': 'URL, yerel M3U dosyası veya örnek liste ile yükleyin.',
      'settings.m3uPlaceholder': 'https://ornek.com/playlist.m3u',
      'settings.loadUrl': 'URL Yükle',
      'settings.uploadFile': 'Dosya Seç',
      'settings.loadSample': 'Örnek Liste',
      'settings.qrMobileUrl': 'Mobil URL QR',
      'settings.parsing': 'Ayrıştırılıyor... %{percent} ({count})',
      'settings.parsedOk': '{total} öğe yüklendi',
      'settings.playlistError': 'Liste yüklenemedi: {message}',
      'settings.xtreamTitle': 'Xtream Codes Girişi',
      'settings.xtreamServer': 'Sunucu URL (ör. http://host:8080)',
      'settings.xtreamUsername': 'Kullanıcı Adı',
      'settings.xtreamPassword': 'Şifre',
      'settings.connectXtream': 'Xtream Bağlan',
      'settings.xtreamConnecting': 'Xtream API bağlanıyor...',
      'settings.xtreamDetected': 'M3U URL içinden Xtream bilgileri algılandı',
      'settings.tmdbApiKey': 'TMDB API Anahtarı (İsteğe Bağlı)',
      'settings.tmdbPlaceholder': 'Poster ve puanlar için TMDB v3 API anahtarı',
      'settings.tmdbSaved': 'TMDB API anahtarı kaydedildi',

      // Settings: Theme
      'settings.themeTitle': 'Tema / Renk Paleti',
      'settings.themeDesc': 'OLED TV dostu koyu vurgu paletleri.',
      'theme.ocean': 'Okyanus',
      'theme.emerald': 'Zümrüt',
      'theme.sunset': 'Gün Batımı',
      'theme.amethyst': 'Ametist',
      'theme.ruby': 'Yakut',
      'theme.silver': 'Gümüş',

      // Settings: Sleep Timer
      'settings.sleepTitle': 'Uyku Zamanlayıcısı',
      'settings.sleepDesc': 'Süre dolduğunda yayını duraklatır ve TV ekranını kapatır/karartır.',
      'settings.sleepMin': '{min} dk',
      'settings.sleepCancel': 'İptal Et',
      'settings.sleepActive': 'Aktif ({time})',
      'settings.sleepSetToast': 'Uyku zamanlayıcısı {min} dk olarak ayarlandı',
      'settings.sleepCancelledToast': 'Uyku zamanlayıcısı iptal edildi',
      'settings.sleepExpiredToast': 'Uyku zamanlayıcısı süresi doldu',

      // Settings: Experimental
      'settings.expTitle': 'Deneysel',
      'settings.expNote': 'TV yazılımına göre tepki verebilir.',
      'settings.expPictureMode': 'Görüntü Modu',
      'settings.expModeStandard': 'Standart',
      'settings.expModeVivid': 'Canlı',
      'settings.expModeCinema': 'Sinema',
      'settings.expModeSports': 'Spor',
      'settings.expBrightness': 'Parlaklık',
      'settings.expContrast': 'Kontrast',
      'settings.expDecoder': 'Video Çözücü',
      'settings.expDecoderAuto': 'Otomatik',
      'settings.expDecoderAvplay': 'Tizen AVPlay',
      'settings.expDecoderHtml5': 'HTML5 Video',

      // Settings: Updates
      'settings.updateTitle': 'Güncelleme Kontrolü',
      'settings.updateDesc': 'Yeni .wgt sürümleri için GitHub Releases kontrol edilir.',
      'settings.updateCheckBtn': 'Güncellemeleri Kontrol Et',
      'settings.updateQrBtn': 'Release QR Göster',
      'settings.updateChecking': 'GitHub Releases kontrol ediliyor...',
      'settings.updateUpToDate': 'En güncel sürümü kullanıyorsunuz (v{version}).',
      'settings.updateFound': 'Yeni sürüm v{latest} mevcut (mevcut v{current}).',
      'settings.updateError': 'Güncelleme kontrolü başarısız: {message}',
      'settings.updateSideloadHint': 'Telefonunuzla QR okutun veya GitHub Releases üzerinden .wgt indirip USB/Tizen Studio ile kurun.',

      // Settings: Developer & Contact
      'settings.devTitle': 'Geliştirici & İletişim',
      'settings.devDesc': 'Bağlantıyı açmak veya telefonunuza aktarmak için QR kodunu seçin.',
      'settings.devName': 'Serhan Demirel',
      'settings.devWeb': 'Web',
      'settings.devEmail': 'E-posta',
      'settings.devInstagram': 'Instagram',
      'settings.devGithub': 'GitHub',
      'settings.devLinkedin': 'LinkedIn',
      'qr.modalTitle': 'Telefonla Tara',
      'qr.modalClose': 'Kapat'
    }
  };

  function detectSystemLanguage(overrideLocale) {
    var locale = overrideLocale;
    if (!locale) {
      if (root && root.TizenBridge && typeof root.TizenBridge.getSystemLocale === 'function') {
        locale = root.TizenBridge.getSystemLocale();
      } else if (typeof navigator !== 'undefined') {
        locale = (Array.isArray(navigator.languages) && navigator.languages[0]) || navigator.language || 'en-US';
      } else {
        locale = 'en-US';
      }
    }
    var lower = String(locale || '').toLowerCase();
    if (lower.indexOf('tr') === 0) {
      return 'tr';
    }
    return 'en';
  }

  function getLanguagePreference() {
    if (root && root.AppStorage && typeof root.AppStorage.getLanguage === 'function') {
      return root.AppStorage.getLanguage();
    }
    return 'auto';
  }

  function getLanguage() {
    var pref = getLanguagePreference();
    if (pref === 'en' || pref === 'tr') {
      return pref;
    }
    return detectSystemLanguage();
  }

  function setLanguage(pref) {
    var next = (pref === 'en' || pref === 'tr' || pref === 'auto') ? pref : 'auto';
    if (root && root.AppStorage && typeof root.AppStorage.setLanguage === 'function') {
      root.AppStorage.setLanguage(next);
    }
    var resolved = getLanguage();
    if (typeof document !== 'undefined' && document.documentElement) {
      document.documentElement.setAttribute('lang', resolved);
    }
    return resolved;
  }

  function getVoiceLocale() {
    return getLanguage() === 'tr' ? 'tr-TR' : 'en-US';
  }

  function interpolate(str, vars) {
    if (!vars || typeof str !== 'string') {
      return str;
    }
    return str.replace(/\{(\w+)\}/g, function (match, key) {
      return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : match;
    });
  }

  function t(key, vars) {
    var lang = getLanguage();
    var dict = dictionaries[lang] || dictionaries.en;
    var template = Object.prototype.hasOwnProperty.call(dict, key)
      ? dict[key]
      : (Object.prototype.hasOwnProperty.call(dictionaries.en, key) ? dictionaries.en[key] : key);
    return interpolate(template, vars);
  }

  function applyTranslations(container) {
    if (typeof document === 'undefined') {
      return;
    }
    var scope = container || document;
    var resolved = getLanguage();
    if (document.documentElement) {
      document.documentElement.setAttribute('lang', resolved);
    }

    var textNodes = scope.querySelectorAll('[data-i18n]');
    for (var i = 0; i < textNodes.length; i++) {
      var el = textNodes[i];
      var key = el.getAttribute('data-i18n');
      if (key) {
        el.textContent = t(key);
      }
    }

    var placeholders = scope.querySelectorAll('[data-i18n-placeholder]');
    for (var j = 0; j < placeholders.length; j++) {
      var pEl = placeholders[j];
      var pKey = pEl.getAttribute('data-i18n-placeholder');
      if (pKey) {
        pEl.setAttribute('placeholder', t(pKey));
      }
    }

    var titles = scope.querySelectorAll('[data-i18n-title]');
    for (var k = 0; k < titles.length; k++) {
      var tEl = titles[k];
      var tKey = tEl.getAttribute('data-i18n-title');
      if (tKey) {
        tEl.setAttribute('title', t(tKey));
      }
    }
  }

  var AppI18n = {
    dictionaries: dictionaries,
    detectSystemLanguage: detectSystemLanguage,
    getLanguagePreference: getLanguagePreference,
    getLanguage: getLanguage,
    setLanguage: setLanguage,
    getVoiceLocale: getVoiceLocale,
    t: t,
    applyTranslations: applyTranslations
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AppI18n;
  }
  if (root) {
    root.AppI18n = AppI18n;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
