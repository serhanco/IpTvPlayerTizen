(function (root) {
  'use strict';

  var tmdbCache = {};

  function normalizeServer(server) {
    return String(server || '').trim().replace(/\/+$/, '');
  }

  function detectFromUrl(url) {
    if (!url || typeof url !== 'string') {
      return null;
    }
    var trimmed = url.trim();
    var m = trimmed.match(/^(https?:\/\/[^/]+)\/(?:(?:live|movie|series)\/)?([^/?#]+)\/([^/?#]+)\/[^/?#]+(?:\?.*)?$/i);
    if (m && m[2] !== 'get.php' && m[2] !== 'player_api.php') {
      return {
        server: normalizeServer(m[1]),
        username: decodeURIComponent(m[2]),
        password: decodeURIComponent(m[3])
      };
    }

    var qm = trimmed.match(/^(https?:\/\/[^/]+)\/get\.php\?([^#]+)/i);
    if (qm) {
      var qs = qm[2];
      var userMatch = qs.match(/(?:^|&)username=([^&]+)/i);
      var passMatch = qs.match(/(?:^|&)password=([^&]+)/i);
      if (userMatch && passMatch) {
        return {
          server: normalizeServer(qm[1]),
          username: decodeURIComponent(userMatch[1]),
          password: decodeURIComponent(passMatch[1])
        };
      }
    }

    return null;
  }

  function buildApiUrl(server, username, password, action, extraParams) {
    var base = normalizeServer(server) + '/player_api.php?username=' +
      encodeURIComponent(username) + '&password=' + encodeURIComponent(password);
    if (action) {
      base += '&action=' + encodeURIComponent(action);
    }
    if (extraParams) {
      var keys = Object.keys(extraParams);
      for (var i = 0; i < keys.length; i++) {
        base += '&' + encodeURIComponent(keys[i]) + '=' + encodeURIComponent(extraParams[keys[i]]);
      }
    }
    return base;
  }

  function fetchJson(fetchFn, url) {
    return fetchFn(url).then(function (res) {
      if (!res.ok) {
        throw new Error('HTTP ' + res.status);
      }
      return res.json();
    });
  }

  function toCategoryMap(list) {
    var map = {};
    if (!Array.isArray(list)) {
      return map;
    }
    for (var i = 0; i < list.length; i++) {
      var c = list[i];
      if (c && c.category_id !== undefined) {
        map[String(c.category_id)] = c.category_name || '';
      }
    }
    return map;
  }

  function extractQuality(name) {
    if (root && root.M3UParser && typeof root.M3UParser.extractQuality === 'function') {
      return root.M3UParser.extractQuality(name);
    }
    return '';
  }

  function pad2(n) {
    return n < 10 ? '0' + n : String(n);
  }

  function fetchPlaylist(server, username, password, onProgress, fetchImpl) {
    var fetchFn = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) {
      return Promise.reject(new Error('Fetch API unavailable'));
    }
    var srv = normalizeServer(server);
    var user = String(username || '').trim();
    var pass = String(password || '').trim();
    if (!srv || !user || !pass) {
      return Promise.reject(new Error('Missing Xtream credentials'));
    }

    var report = typeof onProgress === 'function' ? onProgress : function () {};
    report({ step: 'categories', percent: 10 });

    return Promise.all([
      fetchJson(fetchFn, buildApiUrl(srv, user, pass, 'get_live_categories')).catch(function () { return []; }),
      fetchJson(fetchFn, buildApiUrl(srv, user, pass, 'get_vod_categories')).catch(function () { return []; }),
      fetchJson(fetchFn, buildApiUrl(srv, user, pass, 'get_series_categories')).catch(function () { return []; })
    ]).then(function (cats) {
      var liveCatMap = toCategoryMap(cats[0]);
      var vodCatMap = toCategoryMap(cats[1]);
      var seriesCatMap = toCategoryMap(cats[2]);

      report({ step: 'streams', percent: 40 });

      return Promise.all([
        fetchJson(fetchFn, buildApiUrl(srv, user, pass, 'get_live_streams')).catch(function () { return []; }),
        fetchJson(fetchFn, buildApiUrl(srv, user, pass, 'get_vod_streams')).catch(function () { return []; }),
        fetchJson(fetchFn, buildApiUrl(srv, user, pass, 'get_series')).catch(function () { return []; })
      ]).then(function (streams) {
        report({ step: 'normalize', percent: 80 });

        var rawLive = Array.isArray(streams[0]) ? streams[0] : [];
        var rawVod = Array.isArray(streams[1]) ? streams[1] : [];
        var rawSeries = Array.isArray(streams[2]) ? streams[2] : [];

        var live = [];
        var movies = [];
        var seriesGroups = [];
        var groupSets = { live: {}, movies: {}, series: {} };
        var xtreamCreds = { server: srv, username: user, password: pass };

        for (var i = 0; i < rawLive.length; i++) {
          var l = rawLive[i];
          var lGroup = liveCatMap[String(l.category_id)] || 'Genel';
          groupSets.live[lGroup] = true;
          var lName = l.name || ('Channel ' + l.stream_id);
          live.push({
            id: 'xt_live_' + l.stream_id,
            streamId: l.stream_id,
            name: lName,
            url: srv + '/live/' + encodeURIComponent(user) + '/' + encodeURIComponent(pass) + '/' + l.stream_id + '.m3u8',
            group: lGroup,
            logo: l.stream_icon || '',
            poster: l.stream_icon || '',
            tvgId: l.epg_channel_id || '',
            category: 'live',
            quality: extractQuality(lName),
            xtream: xtreamCreds
          });
        }

        for (var j = 0; j < rawVod.length; j++) {
          var v = rawVod[j];
          var vGroup = vodCatMap[String(v.category_id)] || 'Filmler';
          groupSets.movies[vGroup] = true;
          var vName = v.name || ('Movie ' + v.stream_id);
          var ext = v.container_extension || 'mp4';
          movies.push({
            id: 'xt_vod_' + v.stream_id,
            streamId: v.stream_id,
            name: vName,
            url: srv + '/movie/' + encodeURIComponent(user) + '/' + encodeURIComponent(pass) + '/' + v.stream_id + '.' + ext,
            group: vGroup,
            logo: v.stream_icon || '',
            poster: v.stream_icon || '',
            rating: v.rating_5based ? String(v.rating_5based) : (v.rating ? String(v.rating) : ''),
            plot: '',
            year: '',
            tvgId: '',
            category: 'movies',
            quality: extractQuality(vName),
            xtream: xtreamCreds
          });
        }

        for (var k = 0; k < rawSeries.length; k++) {
          var s = rawSeries[k];
          var sGroup = seriesCatMap[String(s.category_id)] || 'Diziler';
          groupSets.series[sGroup] = true;
          seriesGroups.push({
            id: 'xt_series_' + s.series_id,
            seriesId: s.series_id,
            name: s.name || ('Series ' + s.series_id),
            poster: s.cover || '',
            group: sGroup,
            rating: s.rating_5based ? String(s.rating_5based) : (s.rating ? String(s.rating) : ''),
            plot: s.plot || '',
            year: s.releaseDate ? String(s.releaseDate).slice(0, 4) : '',
            episodeCount: 0,
            seasons: [],
            seasonList: [],
            xtream: xtreamCreds
          });
        }

        report({ step: 'done', percent: 100 });

        return {
          live: live,
          movies: movies,
          series: [],
          seriesGroups: seriesGroups,
          groups: {
            live: ['Tümü'].concat(Object.keys(groupSets.live).sort()),
            movies: ['Tümü'].concat(Object.keys(groupSets.movies).sort()),
            series: ['Tümü'].concat(Object.keys(groupSets.series).sort())
          },
          stats: {
            total: live.length + movies.length + seriesGroups.length,
            live: live.length,
            movies: movies.length,
            series: 0,
            seriesCount: seriesGroups.length,
            parseMs: 0
          }
        };
      });
    });
  }

  function fetchSeriesInfo(server, username, password, seriesId, fetchImpl) {
    var fetchFn = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) {
      return Promise.reject(new Error('Fetch API unavailable'));
    }
    var srv = normalizeServer(server);
    var user = String(username || '').trim();
    var pass = String(password || '').trim();
    var url = buildApiUrl(srv, user, pass, 'get_series_info', { series_id: seriesId });

    return fetchJson(fetchFn, url).then(function (data) {
      var info = (data && data.info) || {};
      var episodesObj = (data && data.episodes) || {};
      var showName = info.name || '';
      var seasons = [];
      var seasonKeys = Object.keys(episodesObj).sort(function (a, b) {
        return Number(a) - Number(b);
      });

      for (var i = 0; i < seasonKeys.length; i++) {
        var sKey = seasonKeys[i];
        var seasonNum = parseInt(sKey, 10) || 1;
        var rawEps = Array.isArray(episodesObj[sKey]) ? episodesObj[sKey] : [];
        var eps = [];

        for (var j = 0; j < rawEps.length; j++) {
          var ep = rawEps[j];
          var epNum = parseInt(ep.episode_num, 10) || (j + 1);
          var ext = ep.container_extension || 'mp4';
          var epInfo = ep.info || {};
          var epCode = 'S' + pad2(seasonNum) + 'E' + pad2(epNum);
          eps.push({
            id: 'xt_ep_' + ep.id,
            streamId: ep.id,
            name: ep.title || (showName ? showName + ' ' + epCode : epCode),
            showName: showName,
            season: seasonNum,
            episode: epNum,
            episodeCode: epCode,
            url: srv + '/series/' + encodeURIComponent(user) + '/' + encodeURIComponent(pass) + '/' + ep.id + '.' + ext,
            logo: epInfo.movie_image || info.cover || '',
            poster: epInfo.movie_image || info.cover || '',
            plot: epInfo.plot || info.plot || '',
            rating: epInfo.rating ? String(epInfo.rating) : (info.rating ? String(info.rating) : ''),
            category: 'series',
            quality: '',
            xtream: { server: srv, username: user, password: pass }
          });
        }

        eps.sort(function (a, b) {
          return a.episode - b.episode;
        });

        seasons.push({
          season: seasonNum,
          episodes: eps
        });
      }

      return {
        info: info,
        poster: info.cover || '',
        rating: info.rating ? String(info.rating) : '',
        plot: info.plot || '',
        year: info.releaseDate ? String(info.releaseDate).slice(0, 4) : '',
        seasons: seasons
      };
    });
  }

  function cleanTitleForTmdb(title) {
    return String(title || '')
      .replace(/^\s*(4K|UHD|HEVC|FULL\s*HD|FHD|HD|SD)\s*[:|\-\]]\s*/i, '')
      .replace(/\(\d{4}\)/g, '')
      .replace(/\b\d{4}\b$/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }

  function fetchTmdbMetadata(title, year, mediaType, apiKey, fetchImpl) {
    var key = String(apiKey || '').trim();
    if (!key || !title) {
      return Promise.resolve(null);
    }
    var cleaned = cleanTitleForTmdb(title);
    if (!cleaned) {
      return Promise.resolve(null);
    }
    var type = (mediaType === 'tv' || mediaType === 'series') ? 'tv' : 'movie';
    var cacheKey = type + ':' + cleaned.toLowerCase() + ':' + (year || '');
    if (Object.prototype.hasOwnProperty.call(tmdbCache, cacheKey)) {
      return Promise.resolve(tmdbCache[cacheKey]);
    }

    var fetchFn = fetchImpl || (typeof fetch === 'function' ? fetch : null);
    if (!fetchFn) {
      return Promise.resolve(null);
    }

    var url = 'https://api.themoviedb.org/3/search/' + type +
      '?api_key=' + encodeURIComponent(key) +
      '&query=' + encodeURIComponent(cleaned);
    if (year) {
      url += (type === 'tv' ? '&first_air_date_year=' : '&year=') + encodeURIComponent(year);
    }

    return fetchJson(fetchFn, url)
      .then(function (data) {
        var first = data && Array.isArray(data.results) && data.results[0];
        if (!first) {
          tmdbCache[cacheKey] = null;
          return null;
        }
        var meta = {
          poster: first.poster_path ? ('https://image.tmdb.org/t/p/w342' + first.poster_path) : '',
          rating: typeof first.vote_average === 'number' && first.vote_average > 0
            ? first.vote_average.toFixed(1)
            : '',
          plot: first.overview || '',
          year: (first.release_date || first.first_air_date || '').slice(0, 4)
        };
        tmdbCache[cacheKey] = meta;
        return meta;
      })
      .catch(function () {
        return null;
      });
  }

  var XtreamClient = {
    detectFromUrl: detectFromUrl,
    fetchPlaylist: fetchPlaylist,
    fetchSeriesInfo: fetchSeriesInfo,
    fetchTmdbMetadata: fetchTmdbMetadata
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = XtreamClient;
  }
  if (root) {
    root.XtreamClient = XtreamClient;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
