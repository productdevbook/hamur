import { useDialogRootContext as useContext } from '../../../src/dialog'

const wrapped = new WeakMap<object, any>()

/**
 * Upstream's `useDialogRootContext(optional)`: the store, with the React store's `useState(key)`
 * (a read the render tracks, so the part renders again when the state changes).
 */
export function useDialogRootContext(optional?: boolean) {
  const store = (optional ? useContext(true) : useContext()) as any
  if (!store) {
    return undefined
  }
  let proxy = wrapped.get(store)
  if (!proxy) {
    proxy = new Proxy(store, {
      get(target, property) {
        if (property === 'useState') {
          return (key: string, ...args: unknown[]) => target.read(key, ...args)
        }
        const value = Reflect.get(target, property)
        return typeof value === 'function' ? value.bind(target) : value
      },
    })
    wrapped.set(store, proxy)
  }
  return proxy
}
