(function (root) {
  'use strict';

  var DEFAULT_REPO = 'serhanco/IpTvPlayerTizen';
  var DEFAULT_VERSION = '1.0.0';

  function normalizeVersion(v) {
    if (!v) {
      return '0.0.0';
    }
    return String(v).trim().replace(/^v/i, '');
  }

  function compareVersions(a, b) {
    var pa = normalizeVersion(a).split('-')[0].split('.');
    var pb = normalizeVersion(b).split('-')[0].split('.');
    var len = Math.max(pa.length, pb.length);
    for (var i = 0; i < len; i++) {
      var na = parseInt(pa[i] || '0', 10) || 0;
      var nb = parseInt(pb[i] || '0', 10) || 0;
      if (na > nb) {
        return 1;
      }
      if (na < nb) {
        return -1;
      }
    }
    return 0;
  }

  function getCurrentVersion(overrideVersion) {
    if (overrideVersion) {
      return normalizeVersion(overrideVersion);
    }
    if (root && root.TizenBridge && typeof root.TizenBridge.getAppVersion === 'function') {
      return normalizeVersion(root.TizenBridge.getAppVersion());
    }
    return DEFAULT_VERSION;
  }

  function findWgtAsset(assets) {
    if (!Array.isArray(assets)) {
      return null;
    }
    for (var i = 0; i < assets.length; i++) {
      var asset = assets[i];
      if (asset && asset.name && /\.wgt$/i.test(asset.name)) {
        return asset;
      }
    }
    return null;
  }

  function fetchWithTimeout(fetchFn, url, opts, timeoutMs) {
    var ms = typeof timeoutMs === 'number' ? timeoutMs : 8000;
    return new Promise(function (resolve, reject) {
      var settled = false;
      var timer = setTimeout(function () {
        if (!settled) {
          settled = true;
          reject(new Error('Güncelleme kontrolü zaman aşımına uğradı'));
        }
      }, ms);

      fetchFn(url, opts).then(
        function (res) {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            resolve(res);
          }
        },
        function (err) {
          clearTimeout(timer);
          if (!settled) {
            settled = true;
            reject(err);
          }
        }
      );
    });
  }

  function checkForUpdates(options) {
    var opts = options || {};
    var repo = opts.repo || DEFAULT_REPO;
    var currentVersion = getCurrentVersion(opts.currentVersion);
    var fetchFn = opts.fetchImpl || (typeof fetch === 'function' ? fetch : null);

    if (!fetchFn) {
      return Promise.resolve({
        ok: false,
        hasUpdate: false,
        currentVersion: currentVersion,
        error: 'Fetch API kullanılamıyor'
      });
    }

    var apiUrl = 'https://api.github.com/repos/' + repo + '/releases/latest';

    return fetchWithTimeout(
      fetchFn,
      apiUrl,
      {
        method: 'GET',
        headers: {
          Accept: 'application/vnd.github+json'
        }
      },
      opts.timeoutMs || 8000
    )
      .then(function (res) {
        if (!res.ok) {
          throw new Error('GitHub API yanıtı: ' + res.status);
        }
        return res.json();
      })
      .then(function (data) {
        var tagName = (data && data.tag_name) || '';
        var latestVersion = normalizeVersion(tagName);
        var hasUpdate = Boolean(tagName) && compareVersions(latestVersion, currentVersion) > 0;
        var wgtAsset = findWgtAsset(data && data.assets);

        return {
          ok: true,
          hasUpdate: hasUpdate,
          currentVersion: currentVersion,
          latestVersion: latestVersion,
          tagName: tagName,
          releaseName: (data && data.name) || tagName,
          releaseNotes: (data && data.body) || '',
          wgtUrl: wgtAsset ? wgtAsset.browser_download_url : null,
          wgtName: wgtAsset ? wgtAsset.name : null,
          releaseUrl: (data && data.html_url) || ('https://github.com/' + repo + '/releases/latest'),
          publishedAt: (data && data.published_at) || null
        };
      })
      .catch(function (err) {
        return {
          ok: false,
          hasUpdate: false,
          currentVersion: currentVersion,
          releaseUrl: 'https://github.com/' + repo + '/releases/latest',
          error: (err && err.message) || 'Güncelleme kontrolü başarısız'
        };
      });
  }

  function checkSilently(options) {
    return checkForUpdates(options).catch(function () {
      return {
        ok: false,
        hasUpdate: false,
        currentVersion: getCurrentVersion(options && options.currentVersion),
        error: 'Sessiz güncelleme kontrolü başarısız'
      };
    });
  }

  var AppUpdater = {
    DEFAULT_REPO: DEFAULT_REPO,
    DEFAULT_VERSION: DEFAULT_VERSION,
    normalizeVersion: normalizeVersion,
    compareVersions: compareVersions,
    getCurrentVersion: getCurrentVersion,
    checkForUpdates: checkForUpdates,
    checkSilently: checkSilently
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = AppUpdater;
  }
  if (root) {
    root.AppUpdater = AppUpdater;
  }
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
