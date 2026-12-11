// Unified Build Version & Module Cache-Busting Metadata (V3.7)
export const BUILD_VERSION = '3.7.0';
export const BUILD_TAG = 'v3-7-0';
export const BUILD_CODENAME = 'Strategic Clarity & Cross-Device';
export const BASE_COMMIT = 'v3.6.1';
export const BUILD_DATE = '2026-12-11';

export const BUILD_INFO = Object.freeze({
  version: BUILD_VERSION,
  tag: BUILD_TAG,
  codename: BUILD_CODENAME,
  baseCommit: BASE_COMMIT,
  buildDate: BUILD_DATE,
});

export function getVersionDisplayLabel() {
  return `V${BUILD_VERSION} (${BUILD_TAG} · ${BUILD_CODENAME})`;
}
