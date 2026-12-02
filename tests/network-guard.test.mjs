import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/network-guard.js';

const NetworkGuard = globalThis.NetworkGuard;

test('stale reconnect timer from previous session does not overwrite active playing session', async () => {
  const events = [];
  const reconnectCalls = [];
  const guard = NetworkGuard.create({
    skipAutoBind: true,
    isOnline: () => true,
    backoffMs: [25],
    onReconnect: (sessionId, attempt) => {
      reconnectCalls.push({ sessionId, attempt });
    }
  });

  guard.onStateChange((ev) => events.push(ev));

  const session1 = guard.startSession();
  assert.equal(session1, 1);

  // Trigger error on session 1, which schedules a 25ms reconnect timer
  const scheduled = guard.markStreamError(session1, 'timeout');
  assert.equal(scheduled, true);
  assert.equal(guard.getState().state, 'reconnecting');

  // User switches channel -> session 2 starts and immediately begins playing
  const session2 = guard.startSession();
  assert.equal(session2, 2);
  assert.equal(guard.markPlaying(session2), true);
  assert.equal(guard.getState().state, 'connected');

  // Even if a late error event arrives for session 1, it must be ignored
  assert.equal(guard.markStreamError(session1, 'late error'), false);
  assert.equal(guard.getState().state, 'connected');

  // Wait past the 25ms reconnect timer from session 1
  await new Promise((resolve) => setTimeout(resolve, 60));

  assert.equal(reconnectCalls.length, 0);
  assert.equal(guard.getState().state, 'connected');
  assert.equal(guard.getState().activeSessionId, session2);

  // Verify no "Yeniden bağlanıyor..." event was emitted after session 2 started playing
  const session2PlayingIdx = events.findIndex((e) => e.sessionId === session2 && e.state === 'connected');
  assert.ok(session2PlayingIdx !== -1);
  const postPlayingEvents = events.slice(session2PlayingIdx + 1);
  assert.equal(postPlayingEvents.length, 0);

  guard.destroy();
});

test('auto-reconnects active session when network comes back online', () => {
  let online = true;
  const reconnectCalls = [];
  const events = [];

  const guard = NetworkGuard.create({
    skipAutoBind: true,
    isOnline: () => online,
    onReconnect: (sessionId, attempt) => {
      reconnectCalls.push({ sessionId, attempt });
    }
  });

  guard.onStateChange((ev) => events.push(ev));

  const session = guard.startSession();
  guard.markPlaying(session);

  online = false;
  guard.handleOffline();
  assert.equal(guard.getState().state, 'offline');

  online = true;
  guard.handleOnline();
  assert.equal(guard.getState().state, 'reconnecting');
  assert.equal(reconnectCalls.length, 1);
  assert.deepEqual(reconnectCalls[0], { sessionId: session, attempt: 1 });
  assert.ok(events.some((e) => e.message === 'Yeniden bağlanıyor...'));

  guard.destroy();
});
