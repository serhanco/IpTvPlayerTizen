import test from 'node:test';
import assert from 'node:assert/strict';
import '../js/i18n.js';

const AppI18n = globalThis.AppI18n;

test('defaults to English when system locale is non-Turkish and no preference is stored', () => {
  const prevStorage = globalThis.AppStorage;
  const prevBridge = globalThis.TizenBridge;
  try {
    delete globalThis.AppStorage;
    globalThis.TizenBridge = { getSystemLocale: () => 'en-US' };
    assert.equal(AppI18n.getLanguagePreference(), 'auto');
    assert.equal(AppI18n.getLanguage(), 'en');
    assert.equal(AppI18n.getVoiceLocale(), 'en-US');
  } finally {
    if (prevStorage) globalThis.AppStorage = prevStorage;
    else delete globalThis.AppStorage;
    if (prevBridge) globalThis.TizenBridge = prevBridge;
    else delete globalThis.TizenBridge;
  }
});

test('detectSystemLanguage maps tr-TR to tr and en-US / fr-FR to en', () => {
  assert.equal(AppI18n.detectSystemLanguage('tr-TR'), 'tr');
  assert.equal(AppI18n.detectSystemLanguage('tr'), 'tr');
  assert.equal(AppI18n.detectSystemLanguage('en-US'), 'en');
  assert.equal(AppI18n.detectSystemLanguage('fr-FR'), 'en');
});

test('en and tr dictionaries have 100% key parity with no missing or empty entries', () => {
  const enKeys = Object.keys(AppI18n.dictionaries.en).sort();
  const trKeys = Object.keys(AppI18n.dictionaries.tr).sort();

  const missingInTr = enKeys.filter((k) => !Object.prototype.hasOwnProperty.call(AppI18n.dictionaries.tr, k));
  const missingInEn = trKeys.filter((k) => !Object.prototype.hasOwnProperty.call(AppI18n.dictionaries.en, k));

  assert.deepEqual(missingInTr, []);
  assert.deepEqual(missingInEn, []);
  assert.ok(enKeys.length > 100);

  for (const key of enKeys) {
    assert.equal(typeof AppI18n.dictionaries.en[key], 'string');
    assert.ok(AppI18n.dictionaries.en[key].length > 0, `Empty en value for ${key}`);
    assert.equal(typeof AppI18n.dictionaries.tr[key], 'string');
    assert.ok(AppI18n.dictionaries.tr[key].length > 0, `Empty tr value for ${key}`);
  }
});

test('t(key, vars) interpolates variables in active language and falls back for unknown keys', () => {
  const prevStorage = globalThis.AppStorage;
  let storedPref = 'en';
  globalThis.AppStorage = {
    getLanguage: () => storedPref,
    setLanguage: (v) => { storedPref = v; }
  };

  try {
    assert.equal(AppI18n.t('banner.updateAvailable', { version: '1.2.0' }), 'New version available: v1.2.0');
    assert.equal(AppI18n.t('banner.networkReconnectingAttempt', { attempt: 2, max: 5 }), 'Reconnecting... (2/5)');
    assert.equal(AppI18n.t('unknown.missing.key'), 'unknown.missing.key');

    AppI18n.setLanguage('tr');
    assert.equal(AppI18n.getLanguage(), 'tr');
    assert.equal(AppI18n.getVoiceLocale(), 'tr-TR');
    assert.equal(AppI18n.t('banner.updateAvailable', { version: '1.2.0' }), 'Yeni sürüm mevcut: v1.2.0');
    assert.equal(AppI18n.t('settings.sleepMin', { min: 30 }), '30 dk');
  } finally {
    if (prevStorage) globalThis.AppStorage = prevStorage;
    else delete globalThis.AppStorage;
  }
});
