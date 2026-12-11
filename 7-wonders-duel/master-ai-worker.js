/* Web Worker for 7 Wonders Duel Master AI (non-blocking strategy search) */
'use strict';

importScripts('./master-ai-engine.js?v=master-ai-1');

self.onmessage = function (event) {
  const data = event.data || {};
  const { reqId, type, snapshot, pIdx, options } = data;
  try {
    if (type === 'searchMove') {
      const result = self.MasterAIEngine.searchMasterMove(snapshot, pIdx, {
        ...(options || {}),
        alreadySanitized: true
      });
      self.postMessage({ reqId, ok: true, result });
    } else {
      self.postMessage({ reqId, ok: false, error: 'Unknown worker command: ' + type });
    }
  } catch (err) {
    self.postMessage({ reqId, ok: false, error: String(err && err.message ? err.message : err) });
  }
};
