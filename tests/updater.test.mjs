import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/updater.js';

const AppUpdater = globalThis.AppUpdater;

test('normalizes v-prefixed tags and compares semver versions accurately', () => {
  assert.equal(AppUpdater.normalizeVersion('v1.0.0'), '1.0.0');
  assert.equal(AppUpdater.normalizeVersion(' V2.4.1 '), '2.4.1');

  assert.equal(AppUpdater.compareVersions('1.0.0', '1.1.0'), -1);
  assert.equal(AppUpdater.compareVersions('1.1.0', '1.0.0'), 1);
  assert.equal(AppUpdater.compareVersions('v1.0.0', '1.0.0'), 0);
  assert.equal(AppUpdater.compareVersions('1.0.10', '1.0.2'), 1);
  assert.equal(AppUpdater.compareVersions('2.0.0', '1.9.9'), 1);
});

test('checkForUpdates parses GitHub release payload and detects available .wgt update', async () => {
  const mockFetch = async (url) => {
    assert.equal(url, 'https://api.github.com/repos/serhanco/IpTvPlayerTizen/releases/latest');
    return {
      ok: true,
      status: 200,
      json: async () => ({
        tag_name: 'v1.1.0',
        name: 'v1.1.0 - Performans İyileştirmeleri',
        body: '- Daha hızlı kanal geçişi\n- Hata düzeltmeleri',
        html_url: 'https://github.com/serhanco/IpTvPlayerTizen/releases/tag/v1.1.0',
        published_at: '2026-12-01T10:00:00Z',
        assets: [
          {
            name: 'IpTvPlayerTizen-v1.1.0.wgt',
            browser_download_url: 'https://github.com/serhanco/IpTvPlayerTizen/releases/download/v1.1.0/IpTvPlayerTizen-v1.1.0.wgt'
          }
        ]
      })
    };
  };

  const res = await AppUpdater.checkForUpdates({
    currentVersion: '1.0.0',
    fetchImpl: mockFetch
  });

  assert.equal(res.ok, true);
  assert.equal(res.hasUpdate, true);
  assert.equal(res.currentVersion, '1.0.0');
  assert.equal(res.latestVersion, '1.1.0');
  assert.equal(res.tagName, 'v1.1.0');
  assert.equal(res.wgtName, 'IpTvPlayerTizen-v1.1.0.wgt');
  assert.ok(res.wgtUrl.endsWith('.wgt'));
  assert.ok(res.releaseNotes.includes('Daha hızlı kanal geçişi'));
});

test('checkForUpdates returns hasUpdate=false when already on latest version', async () => {
  const mockFetch = async () => ({
    ok: true,
    status: 200,
    json: async () => ({
      tag_name: 'v1.0.0',
      name: 'v1.0.0',
      body: '',
      html_url: 'https://github.com/serhanco/IpTvPlayerTizen/releases/tag/v1.0.0',
      assets: []
    })
  });

  const res = await AppUpdater.checkForUpdates({
    currentVersion: '1.0.0',
    fetchImpl: mockFetch
  });

  assert.equal(res.ok, true);
  assert.equal(res.hasUpdate, false);
  assert.equal(res.wgtUrl, null);
});

test('checkForUpdates handles HTTP error gracefully', async () => {
  const mockFetch = async () => ({
    ok: false,
    status: 404
  });

  const res = await AppUpdater.checkForUpdates({
    currentVersion: '1.0.0',
    fetchImpl: mockFetch
  });

  assert.equal(res.ok, false);
  assert.equal(res.hasUpdate, false);
  assert.match(res.error, /404/);
});
