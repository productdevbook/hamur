/**
 * A small hooks runtime so React function components in test files (`useState`, `useRef`,
 * `useMemo`, `useCallback`) run on a framework with its own reactivity. The adapter hosts every
 * function component in a framework component and calls `renderWithHooks` from its render
 * function; `invalidate` re-renders that host.
 */
export interface HookInstance {
  cells: any[]
  index: number
  invalidate(): void
  /** Effects whose dependencies changed in the last render; `commitEffects` runs them. */
  pending: EffectCell[]
  /** Every effect cell, so `disposeEffects` can run the cleanups. */
  effects: EffectCell[]
}

interface EffectCell {
  deps: readonly unknown[] | undefined
  create: (() => void | (() => void)) | undefined
  cleanup: void | (() => void)
  ran?: boolean
}

let current: HookInstance | null = null

export function createHookInstance(invalidate: () => void): HookInstance {
  return { cells: [], index: 0, invalidate, pending: [], effects: [] }
}

export function renderWithHooks<T>(instance: HookInstance, render: () => T): T {
  const previous = current
  current = instance
  instance.index = 0
  try {
    return render()
  } finally {
    current = previous
  }
}

function cell(init: () => any) {
  if (!current) {
    throw new Error('Hooks can only be called while a function component renders.')
  }
  const instance = current
  const i = instance.index++
  if (!(i in instance.cells)) {
    instance.cells[i] = init()
  }
  return { instance, value: instance.cells[i] }
}

export function useState<T>(initial: T | (() => T)) {
  const { instance, value } = cell(() => {
    const state: { value: T; set(next: T | ((previous: T) => T)): void } = {
      value: typeof initial === 'function' ? (initial as () => T)() : initial,
      set(next) {
        const resolved = typeof next === 'function' ? (next as (p: T) => T)(state.value) : next
        if (!Object.is(resolved, state.value)) {
          state.value = resolved
          instance.invalidate()
        }
      },
    }
    return state
  })
  return [value.value as T, value.set as (next: T | ((previous: T) => T)) => void] as const
}

export function useRef<T>(initial: T) {
  return cell(() => ({ current: initial })).value as { current: T }
}

export function useMemo<T>(factory: () => T, deps: readonly unknown[]) {
  const { value } = cell(() => ({
    deps: undefined as readonly unknown[] | undefined,
    result: undefined as T,
  }))
  if (
    !value.deps ||
    value.deps.length !== deps.length ||
    value.deps.some((d: unknown, i: number) => !Object.is(d, deps[i]))
  ) {
    value.deps = deps
    value.result = factory()
  }
  return value.result as T
}

export function useCallback<T extends (...args: any[]) => any>(
  callback: T,
  deps: readonly unknown[],
) {
  return useMemo(() => callback, deps)
}

/**
 * Effects (`useEffect`, `useLayoutEffect`) are queued while the function component renders. The
 * adapter's host calls `commitEffects` once its DOM is updated (and after every update), and
 * `disposeEffects` when it unmounts. As in React, all cleanups of a commit run before any effect.
 */
export function useEffect(create: () => void | (() => void), deps?: readonly unknown[]) {
  const { instance, value } = cell(() => {
    const created: EffectCell = { deps: undefined, create: undefined, cleanup: undefined }
    current!.effects.push(created)
    return created
  })
  const changed =
    deps === undefined ||
    value.deps === undefined ||
    value.deps.length !== deps.length ||
    value.deps.some((d: unknown, i: number) => !Object.is(d, deps[i])) ||
    !value.ran
  if (changed) {
    value.deps = deps
    value.create = create
    value.ran = true
    instance.pending.push(value)
  }
}

export const useLayoutEffect = useEffect

export function commitEffects(instance: HookInstance) {
  const pending = instance.pending
  instance.pending = []
  for (const effect of pending) {
    const cleanup = effect.cleanup
    effect.cleanup = undefined
    if (typeof cleanup === 'function') {
      cleanup()
    }
  }
  for (const effect of pending) {
    const create = effect.create
    effect.create = undefined
    effect.cleanup = create?.()
  }
}

export function disposeEffects(instance: HookInstance) {
  instance.pending = []
  for (const effect of instance.effects) {
    const cleanup = effect.cleanup
    effect.cleanup = undefined
    if (typeof cleanup === 'function') {
      cleanup()
    }
  }
}

let idCounter = 0

export function useId() {
  return cell(() => `:r${(idCounter++).toString(36)}:`).value as string
}

export function useImperativeHandle<T>(
  ref: { current: T | null } | ((value: T | null) => void) | null | undefined,
  create: () => T,
  deps?: readonly unknown[],
) {
  useEffect(() => {
    const value = create()
    if (typeof ref === 'function') {
      ref(value)
      return () => ref(null)
    }
    if (ref) {
      ref.current = value
      return () => {
        ref.current = null
      }
    }
    return undefined
  }, deps)
}

export function useReducer<S, A>(reducer: (state: S, action: A) => S, initial: S) {
  const [state, setState] = useState(initial)
  const reducerRef = useRef(reducer)
  reducerRef.current = reducer
  const dispatch = useMemo(
    () => (action: A) => setState((previous) => reducerRef.current(previous, action)),
    [],
  )
  return [state, dispatch] as const
}

export function useSyncExternalStore<T>(
  subscribe: (listener: () => void) => () => void,
  getSnapshot: () => T,
) {
  const [, rerender] = useState(0)
  useEffect(() => subscribe(() => rerender((n) => n + 1)), [subscribe])
  return getSnapshot()
}

export function useTransition() {
  return [false, (callback: () => void) => callback()] as const
}

export function useDeferredValue<T>(value: T) {
  return value
}
