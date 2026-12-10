// Unified Build Version & Module Cache-Busting Metadata (V3.6.1)
export const BUILD_VERSION = '3.6.1';
export const BUILD_TAG = 'v3-6-1-rc2';
export const BUILD_CODENAME = 'Core Stability & Mobile Precision';
export const BASE_COMMIT = '451b4ec';
export const BUILD_DATE = '2026-12-10';

export const BUILD_INFO = Object.freeze({
  version: BUILD_VERSION,
  tag: BUILD_TAG,
  codename: BUILD_CODENAME,
  baseCommit: BASE_COMMIT,
  buildDate: BUILD_DATE,
});

export function getVersionDisplayLabel() {
  return `V${BUILD_VERSION} (${BUILD_TAG} · base ${BASE_COMMIT})`;
}
