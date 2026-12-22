let value = 0
const listeners = new Set<(value: number) => void>()

export const store = {
  get: (): number => value,
  add(): void {
    value++
    for (const listener of listeners) listener(value)
  },
  subscribe(listener: (value: number) => void): () => void {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}

export function record(list: "__mounted" | "__cleanups", name: string): void {
  const lists = globalThis as { __mounted?: string[]; __cleanups?: string[] }
  ;(lists[list] ??= []).push(name)
}
