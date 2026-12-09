interface Registration {
  readonly id: string | undefined
  count: number
  readonly stop: () => void
}

const registrations = new WeakMap<object, Registration>()

/**
 * Registers `id` for a part's handle and returns what releases it. A part made again before the one
 * it replaces is disposed leaves its id registered: a second registration of the same id shares the
 * first one, which is released with the last.
 */
export function register(
  handle: { register(id: string | undefined): () => void },
  id: string | undefined,
) {
  const shared = registrations.get(handle)
  const held: Registration =
    shared && shared.id === id ? shared : { id, count: 0, stop: handle.register(id) }
  held.count += 1
  registrations.set(handle, held)
  return () => {
    held.count -= 1
    if (held.count === 0) {
      held.stop()
      if (registrations.get(handle) === held) registrations.delete(handle)
    }
  }
}
