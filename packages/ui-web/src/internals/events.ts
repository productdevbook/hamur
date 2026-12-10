type Props = Record<string, any>

const made = new WeakMap<Element, Props>()

/**
 * A root's `on<Key>Change` options for `keys`: each calls the callback written as the property,
 * then dispatches `<key>change` with `{ value, details }`, as a controlled key's change on web.
 * One function per key and element, so the options stay the same between reads.
 */
export function changeEvents(host: HTMLElement, keys: readonly string[]) {
  let own = made.get(host)
  if (!own) {
    own = {}
    for (const key of keys) {
      const name = `on${key.charAt(0).toUpperCase()}${key.slice(1)}Change`
      own[name] = (value: unknown, details: unknown) => {
        ;(host as Props)[name]?.(value, details)
        host.dispatchEvent(
          new CustomEvent(`${key.toLowerCase()}change`, {
            detail: { value, details },
            composed: true,
          }),
        )
      }
    }
    made.set(host, own)
  }
  return own
}
