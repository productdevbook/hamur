import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import type { SelectRuntime } from '@hamur/ui-dom/popups/selectRuntime'
import { useInstance } from '../internals/primitive.svelte'

type RuntimeStore = SelectRuntime['store']
export type SelectStoreState = RuntimeStore['state'] & {
  id: string | undefined
  disabled: boolean
}

/** The root as `useSelectRootContext` gives it: the popup store's members over the instance's state. */
export interface SelectStore extends Pick<
  RuntimeStore,
  'select' | 'setState' | 'update' | 'set' | 'setOpen' | 'resetOnUnmount' | 'clearPositioning'
> {
  readonly state: SelectStoreState
  subscribe(listener: (state: SelectStoreState) => void): () => void
  readonly context: RuntimeStore['context']
}

const adapters = new WeakMap<AnyInstance, SelectStore>()

/** The root as a reader outside the parts sees it: its state, `setOpen` and the store's context. */
export function useSelectRootContext(): SelectStore {
  const instance = useInstance('select')
  if (!instance) {
    throw new Error(
      'Base UI: SelectRootContext is missing. Select parts must be placed within <Select.Root>.',
    )
  }
  let adapter = adapters.get(instance)
  if (!adapter) {
    const store = () => (instance.api as unknown as SelectRuntime).store
    const stateOf = (view: AnyInstance = instance): SelectStoreState => {
      const options = view.options as Record<string, any>
      return { ...store().state, id: options.id, disabled: Boolean(options.disabled) }
    }
    const bound = <K extends keyof RuntimeStore>(key: K) =>
      ((...args: any[]) => (store()[key] as any)(...args)) as RuntimeStore[K]
    adapter = {
      get state() {
        return stateOf()
      },
      get context() {
        return store().context
      },
      subscribe(listener) {
        let first = true
        const stop = instance.watch((tracker) => {
          const state = stateOf(instance.view(tracker) as never)
          if (first) first = false
          else listener(state)
        })
        const release = store().subscribe(() => listener(stateOf()))
        return () => (stop(), release())
      },
      select: bound('select'),
      setState: bound('setState'),
      update: bound('update'),
      set: bound('set'),
      setOpen: bound('setOpen'),
      resetOnUnmount: bound('resetOnUnmount'),
      clearPositioning: bound('clearPositioning'),
    }
    adapters.set(instance, adapter)
  }
  return adapter
}
