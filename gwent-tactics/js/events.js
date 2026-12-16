/* ==========================================================================
   GWENT TACTICS — Event-Driven Card Ability Bus
   ========================================================================== */
(function (global) {
  "use strict";

  class EventBus {
    constructor() {
      this._listeners = new Map();
    }

    on(eventName, fn) {
      if (!this._listeners.has(eventName)) {
        this._listeners.set(eventName, new Set());
      }
      this._listeners.get(eventName).add(fn);
      return () => this.off(eventName, fn);
    }

    off(eventName, fn) {
      const set = this._listeners.get(eventName);
      if (set) set.delete(fn);
    }

    emit(eventName, payload) {
      const set = this._listeners.get(eventName);
      if (!set) return;
      for (const fn of Array.from(set)) {
        try {
          fn(payload);
        } catch (err) {
          console.error("[GwentEvents] listener error:", eventName, err);
        }
      }
    }

    clear() {
      this._listeners.clear();
    }
  }

  global.GwentEvents = new EventBus();
})(typeof window !== "undefined" ? window : globalThis);
