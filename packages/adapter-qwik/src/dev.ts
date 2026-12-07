const WAIT_MS = 10_000

interface Registry {
  get(symbol: string): Promise<unknown>
  register(entries: Record<string, unknown>): void
}

function createRegistry(): Registry {
  const symbols = new Map<string, unknown>()
  const waiting = new Map<string, Array<(value: unknown) => void>>()
  return {
    register(entries) {
      for (const [symbol, value] of Object.entries(entries)) {
        symbols.set(symbol, value)
        for (const resolve of waiting.get(symbol) ?? []) resolve(value)
        waiting.delete(symbol)
      }
    },
    get(symbol) {
      if (symbols.has(symbol)) return Promise.resolve(symbols.get(symbol))
      return new Promise((resolve, reject) => {
        const timer = setTimeout(
          () => reject(new Error(`Qwik symbol ${symbol} is not in a module this page loaded`)),
          WAIT_MS,
        )
        waiting.set(symbol, [
          ...(waiting.get(symbol) ?? []),
          (value) => {
            clearTimeout(timer)
            resolve(value)
          },
        ])
      })
    },
  }
}

const registry = ((globalThis as { __hamurQwik?: Registry }).__hamurQwik ??= createRegistry())

/** Holds the segments of a module the dev client compiled, under the symbol name their QRL carries. */
export function registerSymbols(entries: Record<string, unknown>): void {
  registry.register(entries)
}
