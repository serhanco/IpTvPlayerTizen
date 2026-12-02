import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/m3u-parser.js';

const M3UParser = globalThis.M3UParser;

test('parses standard M3U with group-title, tvg-logo, and tvg-id', () => {
  const m3u = [
    '#EXTM3U',
    '#EXTINF:-1 tvg-id="trt1.tr" tvg-logo="https://example.com/trt1.png" group-title="Ulusal Kanallar",FULL HD: TRT 1',
    'http://stream.example.com/live/trt1.m3u8',
    '#EXTINF:-1 tvg-logo="https://example.com/inception.jpg" group-title="Sinema",Inception 2010',
    'http://stream.example.com/vod/inception.mp4'
  ].join('\n');

  const result = M3UParser.parseSync(m3u);
  assert.equal(result.stats.total, 2);
  assert.equal(result.live.length, 1);
  assert.equal(result.movies.length, 1);
  assert.equal(result.series.length, 0);

  const live = result.live[0];
  assert.equal(live.name, 'FULL HD: TRT 1');
  assert.equal(live.group, 'Ulusal Kanallar');
  assert.equal(live.logo, 'https://example.com/trt1.png');
  assert.equal(live.tvgId, 'trt1.tr');
  assert.equal(live.quality, 'FULL HD');
  assert.equal(live.category, 'live');

  const movie = result.movies[0];
  assert.equal(movie.name, 'Inception 2010');
  assert.equal(movie.group, 'Sinema');
  assert.equal(movie.category, 'movies');
});

test('parses ALFA_IPTV.m3u-style attribute-less entries and classifies live/movies/series', () => {
  const m3u = [
    '#EXTM3U',
    '#EXTINF:-1,SD: beIN Sports 1',
    'http://alfa.example.com/live/user/pass/1',
    '#EXTINF:-1,Hacks S01-E01',
    'http://alfa.example.com/movie/user/pass/39553.mkv',
    '#EXTINF:-1,Hacks S01-E02',
    'http://alfa.example.com/movie/user/pass/39554.mkv',
    '#EXTINF:-1,Victim Suspect 2023',
    'http://alfa.example.com/movie/user/pass/78798.mkv'
  ].join('\n');

  const result = M3UParser.parseSync(m3u);
  assert.equal(result.stats.total, 4);
  assert.equal(result.stats.live, 1);
  assert.equal(result.stats.series, 2);
  assert.equal(result.stats.movies, 1);
  assert.equal(result.stats.seriesCount, 1);

  assert.equal(result.live[0].name, 'SD: beIN Sports 1');
  assert.equal(result.live[0].quality, 'SD');
  assert.equal(result.live[0].category, 'live');

  assert.equal(result.movies[0].name, 'Victim Suspect 2023');
  assert.equal(result.movies[0].category, 'movies');

  assert.equal(result.seriesGroups.length, 1);
  const hacks = result.seriesGroups[0];
  assert.equal(hacks.name, 'Hacks');
  assert.equal(hacks.episodeCount, 2);
  assert.equal(hacks.seasons[1].length, 2);
  assert.equal(hacks.seasons[1][0].episodeCode, 'S01E01');
  assert.equal(hacks.seasons[1][1].episodeCode, 'S01E02');
});

test('handles CRLF line endings cleanly', () => {
  const m3u = '#EXTM3U\r\n#EXTINF:-1,HD: Kanal D\r\nhttp://example.com/kanald.ts\r\n#EXTINF:-1,4K: Belgesel\r\nhttp://example.com/doc.m3u8\r\n';
  const result = M3UParser.parseSync(m3u);

  assert.equal(result.stats.total, 2);
  assert.equal(result.live[0].name, 'HD: Kanal D');
  assert.equal(result.live[0].url, 'http://example.com/kanald.ts');
  assert.equal(result.live[0].quality, 'HD');
  assert.equal(result.live[1].quality, '4K');
});

test('parseAsync processes chunks and reports progress', async () => {
  const lines = ['#EXTM3U'];
  for (let i = 1; i <= 10; i++) {
    lines.push(`#EXTINF:-1,Kanal ${i}`);
    lines.push(`http://example.com/stream/${i}`);
  }
  const progressEvents = [];
  const result = await M3UParser.parseAsync(lines.join('\r\n'), {
    chunkSize: 4,
    onProgress: (p) => progressEvents.push(p)
  });

  assert.equal(result.stats.total, 10);
  assert.ok(progressEvents.length >= 2);
  assert.equal(progressEvents[progressEvents.length - 1].percent, 100);
});
