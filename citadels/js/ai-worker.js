// Web Worker for non-blocking AI & IS-MCTS computation on desktop & mobile devices.
import { selectAIAction } from './ai.js';

self.onmessage = event => {
  const { id, view, pid, legalActions, difficulty } = event.data || {};
  try {
    const action = selectAIAction(view, pid, legalActions, difficulty || 'normal');
    self.postMessage({ id, ok: true, action });
  } catch (err) {
    self.postMessage({ id, ok: false, error: err?.message || 'AI Worker Error', action: legalActions?.[0] || null });
  }
};
