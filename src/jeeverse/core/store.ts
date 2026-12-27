import { useSyncExternalStore } from 'react'

/** A value outside React, optionally kept in localStorage. Storage can be blocked: then it lasts until reload. */
export class Store<T> {
  private listeners = new Set<() => void>()
  private value: T

  constructor(initial: T, private readonly key?: string) {
    this.value = initial
    if (!key) return
    try {
      const saved = localStorage.getItem(key)
      if (saved) this.value = { ...initial, ...JSON.parse(saved) }
    } catch { /* blocked or damaged: start fresh */ }
  }

  get = () => this.value
  set = (next: T | ((now: T) => T)) => {
    this.value = typeof next === 'function' ? (next as (now: T) => T)(this.value) : next
    if (this.key) try { localStorage.setItem(this.key, JSON.stringify(this.value)) } catch { /* see above */ }
    this.listeners.forEach((l) => l())
  }
  subscribe = (l: () => void) => { this.listeners.add(l); return () => { this.listeners.delete(l) } }
}

export const useStore = <T,>(store: Store<T>) => useSyncExternalStore(store.subscribe, store.get)
