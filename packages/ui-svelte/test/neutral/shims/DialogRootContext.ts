import { useDialogRootContext as useStore } from '../../../src/dialog/context'

/**
 * Upstream's tests read the dialog's store with the React hook `store.useState(key, ...args)`.
 * The Svelte store reads a selector with `read` (tracked by the running render).
 */
export function useDialogRootContext(optional?: boolean) {
  const store = useStore(optional as true)
  if (!store) {
    return store
  }
  return new Proxy(store, {
    get(target, property) {
      if (property === 'useState') {
        return (key: string, ...args: unknown[]) => target.read(key as never, ...args)
      }
      const value = Reflect.get(target, property, target)
      return typeof value === 'function' ? value.bind(target) : value
    },
  })
}
