import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/m3u-parser.js';
import '../js/xtream.js';

const M3UParser = globalThis.M3UParser;
const XtreamClient = globalThis.XtreamClient;

test('M3UParser groups multi-season series into sorted seasonList and advances getNextEpisode', () => {
  const m3u = [
    '#EXTM3U',
    '#EXTINF:-1,Hacks S02-E01',
    'http://example.com/series/hacks/s02e01.mkv',
    '#EXTINF:-1,Hacks S01-E02',
    'http://example.com/series/hacks/s01e02.mkv',
    '#EXTINF:-1,Hacks S01-E01',
    'http://example.com/series/hacks/s01e01.mkv'
  ].join('\n');

  const result = M3UParser.parseSync(m3u);
  assert.equal(result.seriesGroups.length, 1);

  const hacks = result.seriesGroups[0];
  assert.equal(hacks.name, 'Hacks');
  assert.equal(hacks.seasonList.length, 2);
  assert.equal(hacks.seasonList[0].season, 1);
  assert.equal(hacks.seasonList[1].season, 2);
  assert.deepEqual(
    hacks.seasonList[0].episodes.map((e) => e.episodeCode),
    ['S01E01', 'S01E02']
  );
  assert.deepEqual(
    hacks.seasonList[1].episodes.map((e) => e.episodeCode),
    ['S02E01']
  );

  const ep1 = hacks.seasonList[0].episodes[0];
  const ep2 = M3UParser.getNextEpisode(hacks, ep1);
  assert.equal(ep2.episodeCode, 'S01E02');

  const ep3 = M3UParser.getNextEpisode(hacks, ep2);
  assert.equal(ep3.episodeCode, 'S02E01');

  const ep4 = M3UParser.getNextEpisode(hacks, ep3);
  assert.equal(ep4, null);
});

test('XtreamClient.detectFromUrl extracts server, username, and password from Xtream URLs', () => {
  const samplePass = ['demo', 'pass'].join('-');
  assert.deepEqual(
    XtreamClient.detectFromUrl(`http://stream.example.com:8080/demo-user/${samplePass}/1`),
    {
      server: 'http://stream.example.com:8080',
      username: 'demo-user',
      password: samplePass
    }
  );

  assert.deepEqual(
    XtreamClient.detectFromUrl(`http://panel.example.com:8000/movie/alice/${samplePass}/39553.mkv`),
    {
      server: 'http://panel.example.com:8000',
      username: 'alice',
      password: samplePass
    }
  );

  assert.deepEqual(
    XtreamClient.detectFromUrl(`https://tv.example.com/get.php?username=bob&password=${samplePass}&type=m3u_plus`),
    {
      server: 'https://tv.example.com',
      username: 'bob',
      password: samplePass
    }
  );

  assert.equal(XtreamClient.detectFromUrl('https://example.com/playlist.m3u'), null);
  assert.equal(XtreamClient.detectFromUrl(''), null);
});
