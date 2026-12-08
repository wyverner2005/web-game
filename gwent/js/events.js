"use strict";

/**
 * GWENT v2.0 — Unified Event System
 * Decouples game engine state transitions from UI updates, battle log, visual effects, and audio.
 */
window.GwentEvents = (function () {
  const TYPES = Object.freeze({
    CARD_PLAYED: "CARD_PLAYED",
    CARD_DRAWN: "CARD_DRAWN",
    CARD_DISCARDED: "CARD_DISCARDED",
    CARD_DESTROYED: "CARD_DESTROYED",
    ABILITY_TRIGGERED: "ABILITY_TRIGGERED",
    WEATHER_CHANGED: "WEATHER_CHANGED",
    SCORE_CHANGED: "SCORE_CHANGED",
    LEADER_ACTIVATED: "LEADER_ACTIVATED",
    ROUND_ENDED: "ROUND_ENDED",
    MATCH_ENDED: "MATCH_ENDED",
    ROUND_STARTED: "ROUND_STARTED",
    MULLIGAN_SWAPPED: "MULLIGAN_SWAPPED",
    TURN_PASSED: "TURN_PASSED"
  });

  const listeners = new Map();
  let seq = 1;

  function on(eventType, handler) {
    if (typeof handler !== "function") return () => {};
    if (!listeners.has(eventType)) {
      listeners.set(eventType, new Set());
    }
    listeners.get(eventType).add(handler);
    return () => off(eventType, handler);
  }

  function off(eventType, handler) {
    const set = listeners.get(eventType);
    if (set) set.delete(handler);
  }

  function emit(eventType, payload) {
    const evt = {
      id: seq++,
      type: eventType,
      timestamp: Date.now(),
      payload: payload || {}
    };

    const exact = listeners.get(eventType);
    if (exact) {
      for (const fn of Array.from(exact)) {
        try {
          fn(evt);
        } catch (err) {
          console.error(`[GwentEvents] handler error for ${eventType}:`, err);
        }
      }
    }

    const wildcard = listeners.get("*");
    if (wildcard) {
      for (const fn of Array.from(wildcard)) {
        try {
          fn(evt);
        } catch (err) {
          console.error(`[GwentEvents] wildcard handler error:`, err);
        }
      }
    }

    return evt;
  }

  function emitBatch(events) {
    if (!Array.isArray(events)) return;
    for (const e of events) {
      if (e && e.type) {
        emit(e.type, e.payload);
      }
    }
  }

  function clear() {
    listeners.clear();
  }

  return {
    TYPES,
    on,
    off,
    emit,
    emitBatch,
    clear
  };
})();
