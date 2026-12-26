const WAIT_MS = 10_000

interface Registry {
  get(symbol: string): Promise<unknown>
  register(entries: Record<string, unknown>): void
}

function createRegistry(): Registry {
  const symbols = new Map<string, unknown>()
  const waiting = new Map<string, Set<(value: unknown) => void>>()
  return {
    register(entries) {
      for (const [symbol, value] of Object.entries(entries)) {
        // A module Bun evaluates again in a live page (a second Qwik core after a failed build) would hand the page's container another copy's segments; the page keeps its own until it reloads.
        if (symbols.has(symbol)) continue
        symbols.set(symbol, value)
        for (const resolve of waiting.get(symbol) ?? []) resolve(value)
        waiting.delete(symbol)
      }
    },
    get(symbol) {
      if (symbols.has(symbol)) return Promise.resolve(symbols.get(symbol))
      return new Promise((resolve, reject) => {
        let listeners = waiting.get(symbol)
        if (!listeners) waiting.set(symbol, (listeners = new Set()))
        const receive = (value: unknown) => {
          clearTimeout(timer)
          resolve(value)
        }
        const timer = setTimeout(() => {
          listeners.delete(receive)
          if (!listeners.size) waiting.delete(symbol)
          reject(new Error(`Qwik symbol ${symbol} is not in a module this page loaded`))
        }, WAIT_MS)
        listeners.add(receive)
      })
    },
  }
}

const registry = ((globalThis as { __hamurQwik?: Registry }).__hamurQwik ??= createRegistry())

/** Holds the segments of a module the dev client compiled, under the symbol name their QRL carries. */
export function registerSymbols(entries: Record<string, unknown>): void {
  registry.register(entries)
}
