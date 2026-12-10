import {
  Comment,
  computed,
  defineComponent,
  Fragment,
  h,
  inject,
  onActivated,
  onDeactivated,
  provide,
  shallowRef,
  Text,
  watch,
} from 'vue'
import type { InjectionKey, PropType, VNode, VNodeChild } from 'vue'
import { generateId } from '@hamur/ui-utils/generateId'
import {
  createToastManagerCore,
  createToastMetadata,
  createToastSelectors,
  Store,
} from '@hamur/ui-core'
import { mergeProps } from '@hamur/ui-core/props'
import type { ToastManagerEvent, ToastMetadata, ToastState } from '@hamur/ui-core'
import { ToastController } from '@hamur/ui-dom'
import { toastManagerOf, toastPrimitive, toastTags } from '@hamur/ui-dom/toast'
import type { ToastRuntime } from '@hamur/ui-dom/toast'
import { popupTransitionStateMapping } from '@hamur/ui-dom/popups/stateMapping'
import { useId } from 'vue'
import { createParts, detachedInstance, useBarePart, useOption } from '../primitive'
import type { PartLife } from '../primitive'
import { createPortalPart, injectInstance } from '../primitive-popup'
import type { AnchorPositioningProps } from '../positionerProps'
import { isServerRendering } from '../server'
import type { RenderProp } from '../useRender'

// Types

export interface ToastObject<Data extends object = any> {
  id: string
  ref?: { current: HTMLElement | null } | undefined
  title?: VNodeChild
  type?: string | undefined
  description?: VNodeChild
  timeout?: number | undefined
  priority?: 'low' | 'high' | undefined
  transitionStatus?: 'starting' | 'ending' | undefined
  updateKey?: number | undefined
  limited?: boolean | undefined
  height?: number | undefined
  onClose?: (() => void) | undefined
  onRemove?: (() => void) | undefined
  actionProps?: Record<string, any> | undefined
  positionerProps?: ToastManagerPositionerProps | undefined
  data?: Data | undefined
}

export interface ToastManagerPositionerProps extends Omit<AnchorPositioningProps, 'anchor'> {
  anchor?: Element | null | undefined
}

export interface ToastManagerAddOptions<Data extends object = any> extends Omit<
  ToastObject<Data>,
  'id' | 'animation' | 'height' | 'ref' | 'limited' | 'updateKey'
> {
  id?: string | undefined
}

export interface ToastManagerUpdateOptions<Data extends object = any> extends Partial<
  Omit<ToastObject<Data>, 'id' | 'ref' | 'height' | 'transitionStatus' | 'limited' | 'updateKey'>
> {}

export interface ToastManagerPromiseOptions<Value, Data extends object = any> {
  loading: string | ToastManagerUpdateOptions<Data>
  success:
    | string
    | ToastManagerUpdateOptions<Data>
    | ((result: Value) => string | ToastManagerUpdateOptions<Data>)
  error:
    | string
    | ToastManagerUpdateOptions<Data>
    | ((error: any) => string | ToastManagerUpdateOptions<Data>)
}

export interface UseToastManagerReturnValue<Data extends object = any> {
  /** The toasts, read reactively: read it while rendering, not once in `setup`. */
  readonly toasts: ToastObject<Data>[]
  add: <T extends Data = Data>(options: ToastManagerAddOptions<T>) => string
  close: (toastId?: string) => void
  update: <T extends Data = Data>(
    toastId: string,
    options:
      | ToastManagerUpdateOptions<T>
      | ((prevToast: ToastObject<T>) => ToastManagerUpdateOptions<T>),
  ) => void
  promise: <Value, T extends Data = Data>(
    promise: Promise<Value>,
    options: ToastManagerPromiseOptions<Value, T>,
  ) => Promise<Value>
}

export interface ToastManager<Data extends object = any> {
  ' subscribe': (listener: (data: ToastManagerEvent) => void) => () => void
  add: <T extends Data = Data>(options: ToastManagerAddOptions<T>) => string
  close: (id?: string) => void
  update: <T extends Data = Data>(
    id: string,
    updates:
      | ToastManagerUpdateOptions<T>
      | ((prevToast: ToastObject<T>) => ToastManagerUpdateOptions<T>),
  ) => void
  promise: <Value, T extends Data = Data>(
    promiseValue: Promise<Value>,
    options: ToastManagerPromiseOptions<Value, T>,
  ) => Promise<Value>
}

export type { ToastManagerEvent }

/** Creates a toast manager that works outside of components. Pass it to `Toast.Provider`. */
export function createToastManager<Data extends object = any>(): ToastManager<Data> {
  return createToastManagerCore(() => generateId('toast')) as ToastManager<Data>
}

// Names

export const ToastViewportCssVariables = { frontmostHeight: '--toast-frontmost-height' } as const
export const ToastViewportDataAttributes = { expanded: 'data-expanded' } as const
export const ToastRootCssVariables = {
  index: '--toast-index',
  offsetY: '--toast-offset-y',
  height: '--toast-height',
  swipeMovementX: '--toast-swipe-movement-x',
  swipeMovementY: '--toast-swipe-movement-y',
} as const
export const ToastRootDataAttributes = {
  expanded: 'data-expanded',
  limited: 'data-limited',
  type: 'data-type',
  swiping: 'data-swiping',
  swipeDirection: 'data-swipe-direction',
  startingStyle: 'data-starting-style',
  endingStyle: 'data-ending-style',
} as const
export const ToastContentDataAttributes = {
  expanded: 'data-expanded',
  behind: 'data-behind',
  type: 'data-type',
} as const
export const ToastDescriptionDataAttributes = { type: 'data-type' } as const
export const ToastTitleDataAttributes = { type: 'data-type' } as const
export const ToastCloseDataAttributes = { type: 'data-type' } as const
export const ToastActionDataAttributes = { type: 'data-type' } as const
export const ToastPositionerCssVariables = {
  availableWidth: '--available-width',
  availableHeight: '--available-height',
  anchorWidth: '--anchor-width',
  anchorHeight: '--anchor-height',
  transformOrigin: '--transform-origin',
} as const
export const ToastPositionerDataAttributes = {
  anchorHidden: 'data-anchor-hidden',
  side: 'data-side',
  align: 'data-align',
} as const
export const ToastArrowDataAttributes = {
  side: 'data-side',
  align: 'data-align',
  uncentered: 'data-uncentered',
} as const

export const toastRootStateAttributesMapping = {
  transitionStatus: popupTransitionStateMapping.transitionStatus,
  swipeDirection(value: string | undefined) {
    return value ? { [ToastRootDataAttributes.swipeDirection]: value } : null
  },
}

// Store

/**
 * A toast once it lives in the store. `addToast` is the only way in and it always assigns
 * `updateKey`, so unlike the public `ToastObject` it is never missing.
 */
export type StoredToast<Data extends object = any> = ToastObject<Data> & { updateKey: number }

type State = ToastState<StoredToast>
type InitialState = Omit<State, 'toastMetadata'>

const selectors = createToastSelectors<StoredToast>()

export type { ToastMetadata }

export class ToastStore extends Store<State> {
  readonly controller: ToastController<StoredToast>
  private revision = shallowRef(0)

  constructor(initialState: InitialState) {
    super({ ...initialState, toastMetadata: createToastMetadata(initialState.toasts) })
    this.controller = new ToastController<StoredToast>(this)
  }

  override setState(newState: State) {
    super.setState(newState)
    this.revision.value += 1
  }

  select(key: keyof typeof selectors, ...args: any[]) {
    return (selectors[key] as (state: State, ...args: any[]) => any)(this.state, ...args)
  }

  /** Reads a selector and tracks it in the running effect. */
  read(key: keyof typeof selectors, ...args: any[]) {
    void this.revision.value
    return this.select(key, ...args)
  }

  use(key: keyof typeof selectors, ...args: Array<() => unknown>) {
    return computed(() => this.read(key, ...args.map((arg) => arg())))
  }

  setViewport = (viewport: HTMLElement | null) => {
    this.set('viewport', viewport)
  }

  syncProviderProps(timeout: number, limit: number) {
    this.controller.syncProviderProps(timeout, limit)
  }

  disposeEffect = () => this.controller.disposeEffect()

  removeToast(toastId: string, skipOnRemove: boolean = false) {
    this.controller.removeToast(toastId, skipOnRemove)
  }

  addToast = <Data extends object>(toast: ToastManagerAddOptions<Data>): string =>
    this.controller.addToast(toast as any)

  updateToast = <Data extends object>(
    id: string,
    updates:
      | ToastManagerUpdateOptions<Data>
      | ((prevToast: ToastObject<Data>) => ToastManagerUpdateOptions<Data>),
  ) => {
    this.controller.updateToast(id, updates as any)
  }

  updateToastInternal = <Data extends object>(
    id: string,
    updates: Partial<Omit<ToastObject<Data>, 'id' | 'updateKey'>>,
    resetTimer: boolean = false,
    markUpdated: boolean = false,
  ) => {
    this.controller.updateToastInternal(id, updates as any, resetTimer, markUpdated)
  }

  closeToast = (toastId?: string) => {
    this.controller.closeToast(toastId)
  }

  promiseToast = <Value, Data extends object>(
    promiseValue: Promise<Value>,
    options: ToastManagerPromiseOptions<Value, Data>,
  ): Promise<Value> => this.controller.promiseToast(promiseValue, options as any)

  pauseTimers() {
    this.controller.pauseTimers()
  }

  resumeTimers() {
    this.controller.resumeTimers()
  }

  restoreFocusToPrevElement() {
    return this.controller.restoreFocusToPrevElement()
  }

  handleDocumentPointerDown = (event: PointerEvent) => {
    this.controller.handleDocumentPointerDown(event)
  }
}

// Parts

type Props = Record<string, any>
interface ToastScope {
  readonly toast: ToastObject<any>
}

const ScopeKey: InjectionKey<ToastScope> = Symbol('ToastRoot')
const PositionerScopeKey: InjectionKey<ToastScope> = Symbol('ToastPositioner')

const rootError = () =>
  new Error('Base UI: ToastRootContext is missing. Toast parts must be used within <Toast.Root>.')

/** The toast a part belongs to: its Root's, or its Positioner's for the Arrow. */
const keyed = (props: Props, scope: ToastScope, extra?: (name: string) => unknown) =>
  new Proxy(props, {
    get: (target, name: string) =>
      name === 'toast'
        ? scope.toast
        : name === 'partKey'
          ? scope.toast.id
          : (extra?.(name) ?? target[name]),
  })

const within: PartLife = (_, props) => {
  const scope = inject(ScopeKey, undefined)
  if (!scope) throw rootError()
  return { props: keyed(props, scope) }
}

/** An attributes object that is read again on each access: `read` sees the current attributes. */
const live = (read: () => Props): Props =>
  new Proxy({} as Props, {
    get: (_, name: string) => read()[name],
    has: (_, name) => name in read(),
    ownKeys: () => Reflect.ownKeys(read()),
    getOwnPropertyDescriptor: (_, name: string) => ({
      enumerable: true,
      configurable: true,
      value: read()[name],
    }),
  })

const renders = (nodes: unknown): boolean =>
  Array.isArray(nodes)
    ? nodes.some(renders)
    : typeof nodes === 'string' || typeof nodes === 'number'
      ? nodes !== ''
      : Boolean(nodes) &&
        typeof nodes === 'object' &&
        ((nodes as VNode).type === Fragment
          ? renders((nodes as VNode).children)
          : (nodes as VNode).type !== Comment &&
            ((nodes as VNode).type !== Text || (nodes as VNode).children !== ''))

/** Whether the author's `render` has content of its own (a function is taken to). */
const renderHas = (render: any): boolean =>
  typeof render === 'function' ||
  (render?.children && !Array.isArray(render.children)
    ? renders(render.children.default?.())
    : renders(render?.children))

const content = (value: VNodeChild | undefined) =>
  value == null || typeof value === 'boolean' ? [] : Array.isArray(value) ? value : [value]

/** A title or a description: its own id (the author's wins), and nothing without content. */
const label =
  (own: 'title' | 'description'): PartLife =>
  (instance, props, attrs, element) => {
    const base = within(instance, props, attrs, element) as { props: Props }
    const generated = `base-ui-${useId()}`
    const scope = inject(ScopeKey)!
    let shown = false
    return {
      props: base.props,
      attrs: live(() => ({ ...attrs, id: attrs.id ?? generated })),
      children: (slot) => (state) => {
        const given = slot?.(state)
        const out = renders(given) ? given : (content(scope.toast[own] as VNodeChild) as any)
        return ((shown = renders(out)), out)
      },
      hidden: () => !shown && !renderHas(props.render),
    }
  }

/** The Action: the toast's `actionProps` under the author's props, and nothing without content. */
const action: PartLife = (instance, props, attrs, element) => {
  const base = within(instance, props, attrs, element) as { props: Props }
  const scope = inject(ScopeKey)!
  const merged = () => {
    const { children: _, className, ...rest } = (scope.toast.actionProps ?? {}) as Props
    const own = mergeProps(attrs, rest) as Props
    return className ? { ...own, class: [own.class, className] } : own
  }
  let shown = false
  return {
    props: base.props,
    attrs: live(merged),
    children: (slot) => (state) => {
      const own = content(scope.toast.actionProps?.children as VNodeChild)
      const out = (own.length ? own : slot?.(state)) as any
      return ((shown = renders(out)), out)
    },
    hidden: () => !shown && !renderHas(props.render),
  }
}

/** A part that provides its toast to the parts inside it, keyed by the toast's id. */
const providing =
  (key: InjectionKey<ToastScope>): PartLife =>
  (_, props) => {
    const scope: ToastScope = {
      get toast() {
        return props.toast as ToastObject<any>
      },
    }
    provide(key, scope)
    return { props: keyed(props, scope) }
  }

const arrow: PartLife = (_, props) => {
  const scope = inject(PositionerScopeKey, undefined)
  if (!scope) {
    throw new Error(
      'Base UI: ToastPositionerContext is missing. ToastPositioner parts must be placed within <Toast.Positioner>.',
    )
  }
  return { props: keyed(props, scope) }
}

const parts = /* @__PURE__ */ createParts(
  toastPrimitive,
  toastTags,
  {
    props: {},
    outside: 'Base UI: useToastManager must be used within <Toast.Provider>.',
    before: () => () => ({ renderer: { flushSync: (fn: () => void) => fn() } }),
    setup(instance, props) {
      const runtime = () => instance.api as unknown as ToastRuntime
      // Before the parts below set up, so toasts they add are under the committed `limit`.
      const commit = () => {
        if (!isServerRendering()) {
          runtime().commit({
            timeout: props.timeout,
            limit: props.limit,
            toastManager: props.toastManager,
          })
        }
      }
      watch(() => [props.timeout, props.limit, props.toastManager], commit, {
        immediate: true,
        flush: 'sync',
      })
      // A kept-alive page keeps its toasts and stops their timers, as upstream under `<Activity>`.
      onDeactivated(() => runtime().retire())
      onActivated(commit)
      return { attrs: (attrs) => attrs, after: () => [] }
    },
  },
  {
    toast: providing(ScopeKey),
    content: within,
    title: label('title'),
    description: label('description'),
    action,
    close: within,
    positioner: providing(PositionerScopeKey),
    arrow,
  },
)

const Guard = parts.Guard as any
const Announcer = parts.Announcer as any
const toastsOf = (state: { toasts: ToastObject<any>[] }) => state.toasts

const everything = (state: Record<string, unknown>) => {
  const values: unknown[] = []
  for (const key in state) values.push(state[key])
  return values
}
const views = new WeakMap<object, ToastStore>()

/**
 * The nearest `Toast.Provider`'s store: the members of `ToastStore` over its instance (`state` is
 * the instance's, so `state.toasts` is the list). `read` and `use` follow every change of it.
 */
export function useToastProviderContext(): ToastStore {
  const instance = injectInstance(toastPrimitive)
  if (!instance) throw new Error('Base UI: useToastManager must be used within <Toast.Provider>.')
  let view = views.get(instance)
  if (!view) {
    const api = () => instance.api as unknown as ToastRuntime & { host: any; controller: any }
    const revision = useOption(instance, everything)
    const listeners = new Set<(state: State) => void>()
    const select = (key: keyof typeof selectors, ...args: any[]) =>
      (selectors[key] as (state: State, ...args: any[]) => any)(instance.state as any, ...args)
    const stop = instance.watch((tracker) => {
      everything(instance.view(tracker).state as Record<string, unknown>)
      for (const listener of listeners) listener(instance.state as any)
    })
    instance.own(stop)
    view = {
      get state() {
        return instance.state
      },
      get controller() {
        return api().controller
      },
      subscribe(listener: (state: State) => void) {
        listeners.add(listener)
        return () => void listeners.delete(listener)
      },
      setState: (next: State) => api().host.update(next),
      notifyAll: () => api().host.update({ ...instance.state }),
      update: (changes: Partial<State>) => api().host.update(changes),
      set: (key: keyof State, value: unknown) => api().host.set(key, value),
      select,
      read(key: keyof typeof selectors, ...args: any[]) {
        void revision.value
        return select(key, ...args)
      },
      use: (key: keyof typeof selectors, ...args: Array<() => unknown>) =>
        computed(() => view!.read(key, ...args.map((arg) => arg()))),
      setViewport: (viewport: HTMLElement | null) => api().host.set('viewport', viewport),
      syncProviderProps: (timeout: number, limit: number) =>
        api().controller.syncProviderProps(timeout, limit),
      disposeEffect: () => api().controller.disposeEffect(),
      removeToast: (id: string, skipOnRemove?: boolean) =>
        api().controller.removeToast(id, skipOnRemove),
      addToast: (toast: any) => api().controller.addToast(toast),
      updateToast: (id: string, updates: any) => api().controller.updateToast(id, updates),
      updateToastInternal: (
        id: string,
        updates: any,
        resetTimer?: boolean,
        markUpdated?: boolean,
      ) => api().controller.updateToastInternal(id, updates, resetTimer, markUpdated),
      closeToast: (id?: string) => api().controller.closeToast(id),
      promiseToast: (promise: Promise<unknown>, options: any) =>
        api().controller.promiseToast(promise, options),
      pauseTimers: () => api().controller.pauseTimers(),
      resumeTimers: () => api().controller.resumeTimers(),
      restoreFocusToPrevElement: () => api().controller.restoreFocusToPrevElement(),
      handleDocumentPointerDown: (event: PointerEvent) =>
        api().controller.handleDocumentPointerDown(event),
    } as unknown as ToastStore
    views.set(instance, view)
  }
  return view
}

/** Returns the manager of the nearest provider: the toasts and the functions that change them. */
export function useToastManager<Data extends object = any>(): UseToastManagerReturnValue<Data> {
  const instance = injectInstance(toastPrimitive)
  if (!instance) throw new Error('Base UI: useToastManager must be used within <Toast.Provider>.')
  const toasts = useOption(instance, toastsOf)
  return {
    get toasts() {
      return toasts.value as ToastObject<Data>[]
    },
    ...toastManagerOf(instance),
  } as UseToastManagerReturnValue<Data>
}

const elementProps = {
  render: { type: [Object, Function] as PropType<RenderProp<any>>, default: undefined },
}

export const ToastProvider = parts.Root
export const ToastRoot = parts.Toast
export const ToastContent = parts.Content
export const ToastTitle = parts.Title
export const ToastDescription = parts.Description
export const ToastAction = parts.Action
export const ToastClose = parts.Close
export const ToastPositioner = parts.Positioner
export const ToastArrow = parts.Arrow

// Outside a provider the portal still renders, over an instance no toast is added to.
let outside: ReturnType<typeof detachedInstance> | undefined
const PortalPart = /* @__PURE__ */ createPortalPart(
  toastTags,
  'Toast',
  (parts.Portal as any).props,
  () => injectInstance(toastPrimitive) ?? (outside ??= detachedInstance(toastPrimitive)),
  false,
  useBarePart,
)

export const ToastPortal = /* @__PURE__ */ defineComponent({
  name: 'ToastPortal',
  inheritAttrs: false,
  props: {
    ...elementProps,
    container: { type: null as unknown as PropType<any>, default: undefined },
  },
  setup(props, { attrs, slots, expose }) {
    const portal = shallowRef<{ $el: Element | null } | null>(null)
    expose({
      get $el() {
        return portal.value?.$el ?? null
      },
    })
    return () => h(PortalPart as any, { ...attrs, ...props, ref: portal }, slots)
  },
})

/** The viewport with its focus guards, and the announcer that reads high priority toasts again. */
export const ToastViewport = /* @__PURE__ */ defineComponent({
  name: 'ToastViewport',
  inheritAttrs: false,
  props: elementProps,
  setup(props, { attrs, slots, expose }) {
    const instance = injectInstance(toastPrimitive)
    if (!instance) throw new Error('Base UI: useToastManager must be used within <Toast.Provider>.')
    const toasts = useOption(instance, toastsOf)
    const viewport = shallowRef<{ $el: Element } | null>(null)
    // The part renders more than one node, so `$el` would be a text anchor.
    expose({
      get $el() {
        return viewport.value?.$el ?? null
      },
    })
    return () => [
      h(Guard, { partKey: 'before' }),
      h(
        parts.Viewport as any,
        { ...attrs, render: props.render, ref: viewport },
        {
          default: (slot: unknown) => [
            h(Guard, { partKey: 'start' }),
            ...((slots.default?.(slot) as VNode[] | undefined) ?? []),
            h(Guard, { partKey: 'end' }),
          ],
        },
      ),
      h(Announcer, null, {
        default: () =>
          toasts.value
            .filter((toast) => toast.priority === 'high')
            .map((toast) =>
              h('div', { key: toast.id, role: 'alert', 'aria-atomic': true }, [
                h('div', null, toast.title as any),
                h('div', null, toast.description as any),
              ]),
            ),
      }),
    ]
  },
})

export const Toast = {
  Provider: ToastProvider,
  Viewport: ToastViewport,
  Root: ToastRoot,
  Content: ToastContent,
  Description: ToastDescription,
  Title: ToastTitle,
  Close: ToastClose,
  Action: ToastAction,
  Portal: ToastPortal,
  Positioner: ToastPositioner,
  Arrow: ToastArrow,
  useToastManager,
  createToastManager,
}
