import {
  useComboboxDerivedItemsContext as useDerivedItemsContext,
  useComboboxRootContext as useContext,
} from '../../../src/combobox'

const wrapped = new WeakMap<object, any>()

/**
 * Upstream's `useComboboxRootContext()`: the store, with the React store's `useState(key)` (a read
 * the render tracks, so the component renders again when the state changes).
 */
export function useComboboxRootContext() {
  const store = useContext() as any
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

/** Upstream's `useComboboxDerivedItemsContext()`: the items, filtered. */
export function useComboboxDerivedItemsContext() {
  return useDerivedItemsContext().value
}
