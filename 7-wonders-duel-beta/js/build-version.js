/**
 * 7 Wonders Duel — Grand Tabletop & PWA
 * Unified Build, Asset, Save Schema, Rules & Card Data Version Registry
 */
(function (global) {
  const BUILD_VERSION = '3.0.0-gt-pwa.1';
  const ASSET_VERSION = 'v1-e756a25f3c';
  const VERSION_INFO = Object.freeze({
    BUILD_VERSION,
    ASSET_VERSION,
    BUILD_DATE: '2026-12-10',
    BASE_COMMIT: 'c8c8bac837a5260e4aa6e680d7f2d4aa5b59f0cb',
    SAVE_SCHEMA_VERSION: 2,
    RULES_VERSION: '2026.12.10-agora-v2-audit',
    CARD_DATA_VERSION: '2026.12.10-194cards-v1',
    SHELL_CACHE_PREFIX: '7wd-beta-shell-',
    ART_CACHE_PREFIX: '7wd-beta-art-',
    LEGACY_CACHE_PREFIX: '7wd-gt-pwa-',
    SHELL_CACHE: `7wd-beta-shell-${BUILD_VERSION}`,
    ART_CACHE: `7wd-beta-art-${ASSET_VERSION}`,
    CACHE_PREFIX: '7wd-beta-shell-',
    CACHE_NAME: `7wd-beta-shell-${BUILD_VERSION}`,
    APP_SCOPE_HINT: '/web-game/7-wonders-duel-beta/'
  });
  global.DUEL_VERSION = VERSION_INFO;
})(typeof window !== 'undefined' ? window : globalThis);
