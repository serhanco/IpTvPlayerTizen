(function (root) {
  'use strict';

  var VIDEO_EXT_RE = /\.(mkv|mp4|avi|mov|m4v|wmv|flv|webm)(\?.*)?$/i;
  var LIVE_EXT_RE = /\.(m3u8|ts)(\?.*)?$/i;
  var SERIES_RE = /\bS(\d{1,2})[\s._-]*E(\d{1,3})\b/i;
  var SERIES_ALT_RE = /\b(\d{1,2})x(\d{1,3})\b/i;

  function extractAttr(header, attrName) {
    var re = new RegExp(attrName + '\\s*=\\s*"([^"]*)"', 'i');
    var m = header.match(re);
    if (m) {
      return m[1].trim();
    }
    var reSingle = new RegExp(attrName + "\\s*=\\s*'([^']*)'", 'i');
    var m2 = header.match(reSingle);
    return m2 ? m2[1].trim() : '';
  }

  function extractTitle(header) {
    // Find last comma outside quotes
    var inQuotes = false;
    var quoteChar = '';
    var lastComma = -1;
    for (var i = 0; i < header.length; i++) {
      var ch = header.charAt(i);
      if ((ch === '"' || ch === "'") && header.charAt(i - 1) !== '\\') {
        if (!inQuotes) {
          inQuotes = true;
          quoteChar = ch;
        } else if (quoteChar === ch) {
          inQuotes = false;
        }
      } else if (ch === ',' && !inQuotes) {
        lastComma = i;
      }
    }
    if (lastComma !== -1) {
      return header.slice(lastComma + 1).trim();
    }
    return '';
  }

  function extractQuality(name) {
    if (!name) {
      return '';
    }
    var upper = name.toUpperCase();
    // Check prefix patterns like "SD: ", "HD: ", "FHD: ", "4K: ", "HEVC: ", "FULL HD: "
    if (/^\s*(4K|UHD)\b[\s:|\-\]]*/i.test(name) || /\b(4K|UHD|2160P)\b/.test(upper)) {
      return '4K';
    }
    if (/^\s*HEVC\b[\s:|\-\]]*/i.test(name) || /\b(HEVC|H\.?265)\b/.test(upper)) {
      return 'HEVC';
    }
    if (/^\s*(FULL\s*HD|FHD)\b[\s:|\-\]]*/i.test(name) || /\b(FULL\s*HD|FHD|1080P)\b/.test(upper)) {
      return 'FULL HD';
    }
    if (/^\s*HD\b[\s:|\-\]]*/i.test(name) || /\b(HD|720P)\b/.test(upper)) {
      return 'HD';
    }
    if (/^\s*SD\b[\s:|\-\]]*/i.test(name) || /\b(SD|480P)\b/.test(upper)) {
      return 'SD';
    }
    return '';
  }

  function parseSeriesInfo(name, url) {
    var source = name || '';
    var m = source.match(SERIES_RE) || source.match(SERIES_ALT_RE);
    if (!m && url) {
      m = url.match(SERIES_RE);
    }
    if (!m) {
      return null;
    }

    var season = parseInt(m[1], 10);
    var episode = parseInt(m[2], 10);
    if (isNaN(season) || isNaN(episode)) {
      return null;
    }

    var showName = source
      .replace(SERIES_RE, '')
      .replace(SERIES_ALT_RE, '')
      .replace(/[\s\-:|]+$/, '')
      .replace(/^[\s\-:|]+/, '')
      .replace(/\s{2,}/g, ' ')
      .trim();

    if (!showName) {
      showName = source.trim();
    }

    return {
      isSeries: true,
      showName: showName,
      season: season,
      episode: episode,
      code: 'S' + (season < 10 ? '0' + season : season) + 'E' + (episode < 10 ? '0' + episode : episode)
    };
  }

  function classifyEntry(name, url, group) {
    var seriesInfo = parseSeriesInfo(name, url);
    if (seriesInfo) {
      return { category: 'series', seriesInfo: seriesInfo };
    }

    var lowerUrl = (url || '').toLowerCase();
    var lowerGroup = (group || '').toLowerCase();

    if (lowerUrl.indexOf('/series/') !== -1 || lowerGroup.indexOf('dizi') !== -1 || lowerGroup.indexOf('series') !== -1) {
      return { category: 'series', seriesInfo: null };
    }

    if (
      lowerUrl.indexOf('/movie/') !== -1 ||
      lowerUrl.indexOf('/vod/') !== -1 ||
      (VIDEO_EXT_RE.test(lowerUrl) && !LIVE_EXT_RE.test(lowerUrl)) ||
      lowerGroup.indexOf('film') !== -1 ||
      lowerGroup.indexOf('movie') !== -1 ||
      lowerGroup.indexOf('vod') !== -1 ||
      lowerGroup.indexOf('sinema') !== -1
    ) {
      return { category: 'movies', seriesInfo: null };
    }

    return { category: 'live', seriesInfo: null };
  }

  function buildResult(entries, startTime) {
    var live = [];
    var movies = [];
    var series = [];
    var seriesMap = {};
    var groupSets = {
      live: {},
      movies: {},
      series: {}
    };

    for (var i = 0; i < entries.length; i++) {
      var item = entries[i];
      var cat = item.category;
      if (item.group) {
        groupSets[cat][item.group] = true;
      }

      if (cat === 'live') {
        live.push(item);
      } else if (cat === 'movies') {
        movies.push(item);
      } else if (cat === 'series') {
        series.push(item);
        var showKey = (item.showName || item.name || 'Dizi').toLowerCase();
        if (!seriesMap[showKey]) {
          seriesMap[showKey] = {
            id: 'series_' + Object.keys(seriesMap).length,
            name: item.showName || item.name || 'Dizi',
            poster: item.logo || '',
            group: item.group || 'Diziler',
            episodeCount: 0,
            seasons: {}
          };
        }
        var grp = seriesMap[showKey];
        if (!grp.poster && item.logo) {
          grp.poster = item.logo;
        }
        var seasonNum = item.season || 1;
        if (!grp.seasons[seasonNum]) {
          grp.seasons[seasonNum] = [];
        }
        grp.seasons[seasonNum].push(item);
        grp.episodeCount += 1;
      }
    }

    var seriesGroups = [];
    var keys = Object.keys(seriesMap);
    for (var k = 0; k < keys.length; k++) {
      var sg = seriesMap[keys[k]];
      var seasonKeys = Object.keys(sg.seasons).sort(function (a, b) {
        return Number(a) - Number(b);
      });
      var seasonList = [];
      for (var s = 0; s < seasonKeys.length; s++) {
        var sNum = Number(seasonKeys[s]);
        var eps = sg.seasons[seasonKeys[s]].sort(function (a, b) {
          return (a.episode || 0) - (b.episode || 0);
        });
        seasonList.push({
          season: sNum,
          episodes: eps
        });
      }
      sg.seasonList = seasonList;
      seriesGroups.push(sg);
    }

    seriesGroups.sort(function (a, b) {
      return a.name.localeCompare(b.name);
    });

    return {
      live: live,
      movies: movies,
      series: series,
      seriesGroups: seriesGroups,
      groups: {
        live: ['Tümü'].concat(Object.keys(groupSets.live).sort()),
        movies: ['Tümü'].concat(Object.keys(groupSets.movies).sort()),
        series: ['Tümü'].concat(Object.keys(groupSets.series).sort())
      },
      stats: {
        total: entries.length,
        live: live.length,
        movies: movies.length,
        series: series.length,
        seriesCount: seriesGroups.length,
        parseMs: Date.now() - startTime
      }
    };
  }

  function createEntry(index, extinfLine, urlLine, pendingGroup) {
    var name = extractTitle(extinfLine) || ('Kanal ' + (index + 1));
    var tvgId = extractAttr(extinfLine, 'tvg-id');
    var logo = extractAttr(extinfLine, 'tvg-logo');
    var group = extractAttr(extinfLine, 'group-title') || pendingGroup || '';
    var quality = extractQuality(name);
    var classified = classifyEntry(name, urlLine, group);

    if (!group) {
      if (classified.category === 'movies') {
        group = 'Filmler';
      } else if (classified.category === 'series') {
        group = 'Diziler';
      } else {
        group = 'Genel';
      }
    }

    var entry = {
      id: 'ch_' + index,
      name: name,
      url: urlLine,
      group: group,
      logo: logo,
      tvgId: tvgId,
      category: classified.category,
      quality: quality
    };

    if (classified.seriesInfo) {
      entry.showName = classified.seriesInfo.showName;
      entry.season = classified.seriesInfo.season;
      entry.episode = classified.seriesInfo.episode;
      entry.episodeCode = classified.seriesInfo.code;
    }

    return entry;
  }

  function parseSync(text) {
    var startTime = Date.now();
    if (!text || typeof text !== 'string') {
      return buildResult([], startTime);
    }

    var lines = text.split(/\r?\n/);
    var entries = [];
    var currentExtinf = null;
    var pendingGroup = '';

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();
      if (!line) {
        continue;
      }
      if (line.indexOf('#EXTINF:') === 0) {
        currentExtinf = line;
      } else if (line.indexOf('#EXTGRP:') === 0) {
        pendingGroup = line.slice(8).trim();
      } else if (line.charAt(0) === '#') {
        // Ignore other M3U directives
      } else if (currentExtinf !== null) {
        entries.push(createEntry(entries.length, currentExtinf, line, pendingGroup));
        currentExtinf = null;
        pendingGroup = '';
      } else if (/^https?:\/\//i.test(line)) {
        entries.push(createEntry(entries.length, '#EXTINF:-1,Kanal ' + (entries.length + 1), line, pendingGroup));
        pendingGroup = '';
      }
    }

    return buildResult(entries, startTime);
  }

  function parseAsync(text, options) {
    var startTime = Date.now();
    var opts = options || {};
    var chunkSize = opts.chunkSize || 1500;
    var onProgress = typeof opts.onProgress === 'function' ? opts.onProgress : null;

    if (!text || typeof text !== 'string') {
      return Promise.resolve(buildResult([], startTime));
    }

    var lines = text.split(/\r?\n/);
    var totalLines = lines.length;
    var estimatedEntries = Math.max(1, Math.floor(totalLines / 2));
    var entries = [];
    var currentExtinf = null;
    var pendingGroup = '';
    var cursor = 0;

    return new Promise(function (resolve) {
      function processChunk() {
        var processed = 0;
        while (cursor < totalLines && processed < chunkSize) {
          var line = lines[cursor].trim();
          cursor += 1;
          processed += 1;

          if (!line) {
            continue;
          }
          if (line.indexOf('#EXTINF:') === 0) {
            currentExtinf = line;
          } else if (line.indexOf('#EXTGRP:') === 0) {
            pendingGroup = line.slice(8).trim();
          } else if (line.charAt(0) === '#') {
            continue;
          } else if (currentExtinf !== null) {
            entries.push(createEntry(entries.length, currentExtinf, line, pendingGroup));
            currentExtinf = null;
            pendingGroup = '';
          } else if (/^https?:\/\//i.test(line)) {
            entries.push(createEntry(entries.length, '#EXTINF:-1,Kanal ' + (entries.length + 1), line, pendingGroup));
            pendingGroup = '';
          }
        }

        if (onProgress) {
          var pct = Math.min(100, Math.round((cursor / totalLines) * 100));
          onProgress({
            parsed: entries.length,
            totalEstimated: estimatedEntries,
            percent: pct
          });
        }

        if (cursor < totalLines) {
          setTimeout(processChunk, 0);
        } else {
          resolve(buildResult(entries, startTime));
        }
      }

      processChunk();
    });
  }

  function normalizeSeasonList(seriesGroup) {
    if (!seriesGroup) {
      return [];
    }
    if (Array.isArray(seriesGroup.seasonList) && seriesGroup.seasonList.length) {
      return seriesGroup.seasonList;
    }
    if (Array.isArray(seriesGroup.seasons)) {
      return seriesGroup.seasons.slice().sort(function (a, b) {
        return Number(a.season) - Number(b.season);
      });
    }
    if (seriesGroup.seasons && typeof seriesGroup.seasons === 'object') {
      var keys = Object.keys(seriesGroup.seasons).sort(function (a, b) {
        return Number(a) - Number(b);
      });
      var list = [];
      for (var i = 0; i < keys.length; i++) {
        list.push({
          season: Number(keys[i]),
          episodes: seriesGroup.seasons[keys[i]] || []
        });
      }
      return list;
    }
    return [];
  }

  function getNextEpisode(seriesGroup, currentEpisode) {
    if (!seriesGroup || !currentEpisode) {
      return null;
    }
    var seasons = normalizeSeasonList(seriesGroup);
    if (!seasons.length) {
      return null;
    }

    var curSeason = Number(currentEpisode.season || 1);
    var curEpNum = Number(currentEpisode.episode || 0);
    var curId = currentEpisode.id;

    for (var s = 0; s < seasons.length; s++) {
      var seasonObj = seasons[s];
      var eps = seasonObj.episodes || [];
      if (Number(seasonObj.season) === curSeason) {
        for (var e = 0; e < eps.length; e++) {
          var ep = eps[e];
          var isMatch = (curId && ep.id === curId) || (Number(ep.episode) === curEpNum);
          if (isMatch) {
            if (e + 1 < eps.length) {
              return eps[e + 1];
            }
            // End of current season -> first episode of next season
            for (var ns = s + 1; ns < seasons.length; ns++) {
              if (seasons[ns].episodes && seasons[ns].episodes.length) {
                return seasons[ns].episodes[0];
              }
            }
            return null;
          }
        }
      }
    }
    return null;
  }

  var M3UParser = {
    extractQuality: extractQuality,
    parseSeriesInfo: parseSeriesInfo,
    classifyEntry: classifyEntry,
    getNextEpisode: getNextEpisode,
    parseSync: parseSync,
    parseAsync: parseAsync
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = M3UParser;
  }
  if (root) {
    root.M3UParser = M3UParser;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
