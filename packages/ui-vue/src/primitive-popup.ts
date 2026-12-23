/**
 * The popup parts of the generic Vue renderer (01 · Architecture, As built BN-442): what a root
 * implements for the `popup` capability of any popup primitive, once. It imports core, dom and Vue
 * only, never a component.
 *
 * - **Root:** the `renderer` option (the enclosing floating tree, the direction), `v-model:open`
 *   and the `.once` listeners, `actionsRef`, the handle's attach before the children render, and
 *   the default slot given `{ payload }`.
 * - **Trigger:** with a `handle`, it renders with the root attached to it, and with a standby
 *   instance until one attaches; the element stays while it moves between instances.
 * - **Portal:** renders into `container`, else the enclosing portal's node, else the body; beside
 *   it the outside focus guards and the `aria-owns` span while the state's `guards` is true.
 * - **Positioner, Popup:** a floating tree node, the popup's capture handlers for the presses
 *   inside nested portals, and `committed()` after each commit.
 * - **Viewport:** wraps the children in the `data-current` element keyed by the state's `viewportKey`.
 */
import {
  computed,
  Fragment,
  Teleport,
  defineComponent,
  h,
  inject,
  nextTick,
  onBeforeMount,
  onBeforeUnmount,
  onMounted,
  onUpdated,
  provide,
  shallowRef,
  useId,
  watch,
} from 'vue'
import type { Component, ComputedRef, InjectionKey, Ref, ShallowRef, Slots, VNode } from 'vue'
import { awakeApi as runtime } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Primitive } from '@hamur/ui-core/primitive/index'
import {
  focusGuardAria,
  ownerVisuallyHidden,
  placeAfterPortalNode,
  placeTriggerGuardAfterPortalNode,
} from '@hamur/ui-dom/popups/portalOwner'
import { INITIAL_POSITIONER_STYLE } from '@hamur/ui-dom/popups/popupSlots'
import { visuallyHidden } from '@hamur/ui-utils/visuallyHidden'
import { styleToString } from '@hamur/ui-core'
import { useDirection } from './direction'
import { withState } from './listbox/lives'
import type { boundedSlot } from './listbox/lives'
import {
  callAll,
  createBareParts,
  detachedInstance,
  injectInstance,
  styleObject,
  useBarePart,
  useOption,
  useSelect,
} from './primitive'
import type { usePart } from './primitive'
import type { PartLife, Parts, RootCapability, Tags, UsePartProps } from './primitive'
import { PortalKey, usePopupBubbling, usePortalBubbling } from './portal-bubbling'
import type { PortalContext } from './portal-bubbling'
import { isHydrating, isServerRendering } from './server'
import { FloatingTreeStore, provideFloatingTree, useFloatingTree } from './tree'
import { resolveElementTarget } from './useRender'

type Props = Record<string, any>
type Children = ((slot: any) => VNode[]) | undefined
interface Handle {
  readonly instance: AnyInstance | null
  subscribeStore(listener: () => void): () => void
  attach(instance: AnyInstance): () => void
  registerTrigger(id: string, element: Element): () => void
}

const PortalNodeKey: InjectionKey<Ref<HTMLElement | null>> = Symbol('PopupPortalNode')
/** Where a part sits below the root: in the portal, or in the positioner. */
export const WithinKey: InjectionKey<'portal' | 'positioner'> = Symbol('PopupWithin')
/** Whether the enclosing Portal keeps its popup mounted. */
export const PortalKeepMountedKey: InjectionKey<ComputedRef<boolean>> =
  Symbol('PopupPortalKeepMounted')
const payloadOf = (state: { payload: unknown }) => state.payload
const guardsOf = (state: { guards: boolean }) => state.guards

const flag = (value: unknown) => (value === '' ? true : value)

/** Options a root adds to its instance's, called in the root's `setup` (a provider's instance, a listener). */
export type RootExtra = (props: Props, attrs: Props, renderer: Props) => Props | (() => Props)
export interface PopupPartsOptions<
  X = {},
  S = {},
  L extends Record<string, PartLife<any, any>> = {},
> {
  root?: RootExtra
  /** The lives of the parts (`createParts`), a popup's too: a style applier, a generated key. */
  lives?: L & Record<string, PartLife>
  /** What the root does besides the popup's (Select's hidden inputs): its props, options and setup. */
  capability?: RootCapability<X, S>
  /** Whether the portal, positioner and popup run their children in a boundary (Select's items are many). */
  bounded?: boolean
  /** The slots that render with no root around them (a Menu's groups), on a standby instance. */
  standalone?: readonly string[]
  /** Props of the popup the component does not declare. */
  hiddenPopupProps?: readonly string[]
  /** Whether the positioner is the root's own floating node (its `renderer.nodeId`), not a node of its own. */
  rootNode?: boolean
  /** Whether the trigger, positioner and popup call their default slot with the state's members too. */
  stateSlots?: boolean
  /**
   * Whether the runtime waits for the root's commit to run what upstream runs in an effect after
   * a render (`renderer.rendering`: from the root's render to its `mounted` or `updated`).
   */
  commits?: boolean
  /** Whether the trigger binds with its element's ref, before a ref the author puts on it (React's `bindFirst`). */
  bindFirst?: boolean
}

const focusTargets = new WeakMap<object, Function>()
/**
 * `initialFocus` and `finalFocus` with a ref or a component instance read as their element, when
 * the popup asks for it: the element may mount after the popup renders.
 */
export function focusTarget(value: unknown): unknown {
  if (typeof value !== 'function') {
    if (typeof value !== 'object' || value === null || value instanceof Element) return value
    let lazy = focusTargets.get(value)
    if (!lazy) {
      lazy = () => resolveElementTarget(value)
      focusTargets.set(value, lazy)
    }
    return lazy
  }
  let wrapped = focusTargets.get(value)
  if (!wrapped) {
    wrapped = (...args: unknown[]) => resolveElementTarget(value(...args))
    focusTargets.set(value, wrapped)
  }
  return wrapped
}

/** The listener name Vue reads as the DOM event: `onMouseDownCapture` is `onMousedownCapture`. */
const listenerName = (key: string) => {
  const [, type, capture = ''] = /^on(.+?)(Capture)?$/.exec(key)!
  return `on${type.charAt(0).toUpperCase()}${type.slice(1).toLowerCase()}${capture}`
}

/** The author's handlers, then the runtime's, under the author's own spelling of each name. */
function chain(attrs: Props, own: Props | null) {
  if (!own) return attrs
  const merged: Props = { ...attrs }
  for (const key of Object.keys(own)) {
    const name = listenerName(key)
    const existing = Object.keys(merged).find((other) => other.toLowerCase() === name.toLowerCase())
    merged[existing ?? name] = [
      ...([] as unknown[]).concat(merged[existing ?? name] ?? []),
      own[key],
    ]
  }
  return merged
}

let primer: Ref<number> | undefined
/**
 * Queues Vue's render flush at the start of a trigger's press. The popup layer queues microtasks
 * of its own while it handles the press (focus waits one for the commit), and the kernel notifies
 * the parts at the end of the press's batch, so Vue's flush, queued by that notification, would
 * run after them and move focus into a popup that is still hidden.
 */
const prime = () => {
  if (!primer) {
    const count = shallowRef(0)
    watch(count, () => {}, { flush: 'pre' })
    primer = count
  }
  primer.value += 1
}

/** `handler` before the author's handlers for `type`, under the author's own spelling of it. */
function before(attrs: Props, type: string, handler: () => void) {
  const name =
    Object.keys(attrs).find((key) => key.toLowerCase() === `on${type}`) ??
    `on${type.charAt(0).toUpperCase()}${type.slice(1)}`
  return { ...attrs, [name]: [handler, ...([] as unknown[]).concat(attrs[name] ?? [])] }
}

/** What a root does with the commit of the runtime, besides calling it: the anchored popups' (`commits`). */
export interface Tracker {
  /** Whether the runtime waits for the root's commit before it runs what upstream runs in an effect. */
  rendering(server: boolean): boolean
  /** Called each time the root's options are read. */
  begin(): void
  /** Called in the root's `setup`: runs the commit once mounted and after each update. */
  setup(instance: AnyInstance): void
}
const tracks = new WeakMap<object, Tracker>()

export function popupRoot(
  primitive: Primitive,
  root?: RootExtra,
  tracker?: () => Tracker,
): RootCapability {
  const popup = primitive.capabilities.popup as Props | undefined
  const inTree = popup?.tree !== false
  const nested = popup?.nest != null
  const modal = 'modal' in primitive.options
  return {
    props: {},
    before(props, attrs) {
      let tree = useFloatingTree()
      if (inTree && !tree) provideFloatingTree((tree = new FloatingTreeStore()))
      const direction = useDirection()
      const parent = nested ? injectInstance(primitive) : undefined
      const server = isServerRendering()
      const track = tracker?.()
      if (track) tracks.set(props, track)
      const renderer = {
        // The server has no commit: what the runtime holds back for one never runs there.
        ...(track && { rendering: () => track.rendering(server) }),
        // Vue renders in a microtask: there is no synchronous commit to ask for.
        flushSync: (fn: () => void) => fn(),
        // A queued update starts after the task's microtasks queued so far: a second hop lands after it.
        defer: (fn: () => void) => queueMicrotask(() => void nextTick(fn)),
        tree,
        parent,
        get rtl() {
          return direction.value === 'rtl'
        },
      }
      // Vue's `emit` runs an `Once` listener (`@open-change.once`) the first time only.
      const emitted = new Set<string>()
      const once = (name: string, args: unknown[]) => {
        if (attrs[name] && !emitted.has(name)) {
          emitted.add(name)
          callAll(attrs[name], args)
        }
      }
      const extra = {
        renderer,
        onOpenChange(open: boolean, details: { isCanceled?: boolean }) {
          callAll(props.onOpenChange, [open, details])
          once('onOpenChangeOnce', [open, details])
          if (!details?.isCanceled) {
            callAll(attrs['onUpdate:open'], [open])
            once('onUpdate:openOnce', [open])
          }
        },
        onOpenChangeComplete(open: boolean) {
          callAll(props.onOpenChangeComplete, [open])
          once('onOpenChangeCompleteOnce', [open])
        },
      }
      const own = root?.(props, attrs, renderer)
      return () => {
        track?.begin()
        return {
          ...extra,
          ...(typeof own === 'function' ? own() : own),
          open: flag(props.open),
          ...(modal && { modal: flag(props.modal) }),
        }
      }
    },
    setup(instance, props, _attrs, _expose) {
      // A root inside another popup's portal or positioner is outside its own.
      provide(WithinKey, null as never)
      // Before the children render, so they find the handle attached. While hydrating, once
      // mounted: a detached trigger takes over the server markup, which the server rendered for
      // the handle's own closed state, and switches to this root after.
      let detach: (() => void) | undefined
      const attach = () => {
        detach?.()
        detach = (props.handle as Handle | undefined)?.attach(instance)
      }
      ;(isHydrating() ? onMounted : onBeforeMount)(attach)
      watch(() => props.handle, attach, { flush: 'sync' })
      onBeforeUnmount(() => detach?.())
      // A root with no rendered part still builds its runtime once mounted (a drawer reports to its provider).
      const track = tracks.get(props)
      if (track) track.setup(instance)
      else onMounted(() => runtime(instance)?.commit?.())
      const payload = useSelect(instance, payloadOf)
      return {
        attrs: (attrs) => attrs,
        after: () => [],
        slot: (children) => children?.({ payload: payload.value }),
      }
    },
  }
}

/**
 * The Portal part of a popup's primitive: its element in the container, its subtree inside, the
 * focus guards while the state's `guards` is true. `watchArrivals` re-marks the outside elements
 * when a portal mounts below it (a popup with no positioner).
 */
export function createPortalPart(
  tags: Record<string, string>,
  component: string,
  portalProps: Record<string, unknown>,
  useInstance: () => AnyInstance,
  watchArrivals: boolean,
  use: typeof usePart,
  bound?: PopupKit['bound'],
) {
  return defineComponent({
    name: `${component}Portal`,
    inheritAttrs: false,
    props: portalProps as never,
    setup(props: UsePartProps, { attrs, slots, expose }) {
      const instance = useInstance()
      const parent = inject(PortalNodeKey, null)
      const node = shallowRef<HTMLElement | null>(null)
      const target = shallowRef<Element | null>(null)
      provide(PortalNodeKey, node)
      provide(
        PortalKeepMountedKey,
        computed(() => Boolean(props.keepMounted)),
      )
      provide(WithinKey, 'portal')
      const legacyPortal: PortalContext = {
        get portalNode() {
          return node.value
        },
        beforeInsideRef: { current: null },
        afterInsideRef: { current: null },
        beforeOutsideRef: { current: null },
        afterOutsideRef: { current: null },
        setFocusManagerState() {},
      }
      provide(PortalKey, legacyPortal)
      usePortalBubbling(node)
      expose({
        get $el() {
          return node.value
        },
      })
      const resolve = () => {
        const container = props.container
        if (container === null) return null
        return (
          resolveElementTarget<Element | null | undefined>(container) ??
          parent?.value ??
          document.body
        )
      }
      // The server renders no portal, and hydration takes over that markup first. Otherwise a
      // known container is used in the first pass, so the Root's refs attach with the mount.
      if (
        typeof document !== 'undefined' &&
        !isServerRendering() &&
        !isHydrating() &&
        !(props.container && resolveElementTarget(props.container) == null) &&
        // A portal below another waits for the node it goes in: the marks of the outside elements
        // read where it is, and a first pass in the body leaves the node outside them.
        !(parent && !parent.value && props.container === undefined)
      ) {
        target.value = resolve()
      }
      const sync = () => {
        const next = resolve()
        if (next !== target.value) target.value = next
      }
      onMounted(sync)
      watch(() => [props.container, parent?.value], sync, { flush: 'sync' })
      // A `{ current }` ref is not reactive: a replaced element is seen when this renders again.
      onUpdated(sync)
      const guardsOn = useSelect(instance, guardsOf)
      const id = `base-ui-${useId()}`
      const part = use(
        instance,
        'portal',
        tags.portal,
        (element) => {
          node.value = (element as HTMLElement | undefined) ?? null
        },
        true,
      )
      const children = bound ? bound() : (slot: Children) => slot
      const guards = {
        before: null as HTMLElement | null,
        owner: null as HTMLElement | null,
        after: null as HTMLElement | null,
      }
      // Vue anchors the guards in the fragment, before a portal node that is a sibling of it:
      // they go where upstream mounts them, after the node.
      // The trigger's guard, mounted while the portal node was already there, follows the node.
      let seen: Element | null = null
      let hadNode = false
      const place = () => {
        if (node.value) {
          placeAfterPortalNode(node.value, [guards.before, guards.owner, guards.after])
        }
        const api = runtime(instance)
        const guard = (api?.store?.context.triggerFocusTargetRef?.current as Element | null) ?? null
        if (guard && guard !== seen && hadNode) {
          placeTriggerGuardAfterPortalNode(guard, api!.store.state.positionerElement)
        }
        seen = guard
        hadNode = node.value != null
      }
      onMounted(place)
      onUpdated(place)
      // A component portaled below this one mounts a render after the popup: marking the outside
      // elements runs again when it arrives (React mounts it before the popup's effect).
      let arrivals: MutationObserver | undefined
      if (watchArrivals) {
        onMounted(() => {
          if (typeof MutationObserver === 'undefined' || !node.value) return
          arrivals = new MutationObserver(() => {
            const store = runtime(instance)?.store
            store?.setState({ ...store.state })
          })
          arrivals.observe(node.value, { childList: true, subtree: true })
        })
      }
      onBeforeUnmount(() => {
        arrivals?.disconnect()
        guards.before?.remove()
        guards.owner?.remove()
        guards.after?.remove()
      })
      const guard = (side: 'before' | 'after', api: Props) =>
        h('span', {
          ref: (el: any) => {
            guards[side] = el
            api.portalGuards.refs[`${side}OutsideRef`].current = el
          },
          tabindex: 0,
          ...focusGuardAria(),
          'data-type': 'outside',
          'data-base-ui-focus-guard': '',
          style: styleToString(visuallyHidden as Record<string, unknown>),
          onFocusin: (event: FocusEvent) => api.portalGuards[`${side}Outside`](event),
        })
      return () => {
        const element = part({ ...props }, { id, ...attrs }, children(slots.default as Children))
        const api = runtime(instance)
        const shown = guardsOn.value && node.value && element && api
        return h(Fragment, [
          target.value && element ? h(Teleport, { to: target.value }, [element]) : null,
          shown ? guard('before', api) : null,
          shown
            ? h('span', {
                ref: (el: any) => {
                  guards.owner = el
                },
                role: api.ownerRole,
                'aria-owns': node.value!.id,
                style: styleToString(ownerVisuallyHidden as Record<string, unknown>),
              })
            : null,
          shown ? guard('after', api) : null,
        ])
      }
    },
  })
}

type PositionerArgs = [
  base: Record<string, any>,
  tags: Record<string, string>,
  component: string,
  lives: Record<string, PartLife>,
  bound: PopupKit['bound'] | undefined,
  inTree: boolean,
  rootNode: boolean | undefined,
  useInstance: () => AnyInstance,
  withSlotState: (slot: Children) => Children,
]
/** The anchored popup's Positioner and Viewport and the bounded slot, kept out of a Dialog's bundle. */
export interface PopupKit {
  /** The anchored popup's parts hold values (Select's, Combobox's inputs): they use the full `usePart`. */
  use: typeof usePart
  parts: typeof createBareParts
  bound: typeof boundedSlot
  capability(
    primitive: Primitive,
    root: RootExtra | undefined,
    extra: RootCapability | undefined,
    commits: boolean | undefined,
  ): RootCapability
  Positioner(...args: PositionerArgs): Component
  viewport(
    instance: AnyInstance,
    tags: Record<string, string>,
    props: UsePartProps,
    attrs: Props,
    slots: Slots,
  ): () => VNode | null
}

export function createPopupParts(
  primitive: Primitive,
  tags: Record<string, string>,
  component: string,
  provided: Record<string, Primitive>,
  options: PopupPartsOptions<any, any, any> = {},
  kit?: PopupKit,
) {
  const {
    root: rootExtra,
    lives = {},
    capability: rootOwn,
    bounded,
    standalone,
    hiddenPopupProps,
    rootNode,
    stateSlots,
    commits,
    bindFirst,
  } = options
  const bound = bounded ? kit!.bound : undefined
  const use = kit?.use ?? useBarePart
  const capability = primitive.capabilities.popup as Props | undefined
  const inTree = capability?.tree !== false
  const anchored = 'positioner' in tags
  const withSlotState = (slot: Children): Children => (stateSlots && slot ? withState(slot) : slot)
  const base = (kit?.parts ?? createBareParts)(
    primitive,
    tags as never,
    kit ? kit.capability(primitive, rootExtra, rootOwn, commits) : popupRoot(primitive, rootExtra),
    lives as never,
    standalone,
  ) as Record<string, any>
  const useInstance = () => {
    const instance = injectInstance(primitive)
    if (!instance) {
      throw new Error(
        `Base UI: ${component}RootContext is missing. ` +
          `${component} parts must be placed within <${component}.Root>.`,
      )
    }
    return instance
  }
  const { partKey: _key, ...triggerProps } = base.Trigger?.props ?? {}
  const Trigger =
    base.Trigger &&
    defineComponent({
      name: `${component}Trigger`,
      inheritAttrs: false,
      props: { ...triggerProps, id: { type: String, default: undefined } },
      setup(props: UsePartProps, { attrs, slots }) {
        const root = injectInstance(primitive)
        const handle = () => props.handle as Handle | undefined
        if (!root && !handle()) {
          throw new Error(
            rootOwn?.triggerOutside ??
              rootOwn?.outside ??
              (capability?.nest != null
                ? `Base UI: <${component}.Trigger> must be used within <${component}.Root> or provided with a handle.`
                : `Base UI: <${component}.Trigger> must be either used within a <${component}.Root> ` +
                  'component or provided with a handle.'),
          )
        }
        const instances = Object.entries(provided).map(([name, of]) => [name, injectInstance(of)])
        // While hydrating it starts on the standby instance, as the server rendered it.
        const attached = shallowRef<AnyInstance | null>(
          isHydrating() ? null : (handle()?.instance ?? null),
        )
        let standby: AnyInstance | undefined
        const instance = () => attached.value ?? root ?? (standby ??= detachedInstance(primitive))
        let stop: (() => void) | undefined
        const follow = () => {
          stop?.()
          const sync = () => {
            attached.value = handle()?.instance ?? null
          }
          sync()
          stop = handle()?.subscribeStore(sync)
        }
        onMounted(follow)
        watch(handle, follow, { flush: 'sync' })
        onBeforeUnmount(() => stop?.())
        const generated = `base-ui-${useId()}`
        // A detached trigger's element under its id, for an open by id before it binds to the root.
        let element: Element | undefined
        let registered: { handle: Handle; key: string; element: Element } | undefined
        let release: (() => void) | undefined
        let key = generated
        const register = () => {
          const next = element && handle() ? { handle: handle()!, key, element } : undefined
          if (
            registered?.handle === next?.handle &&
            registered?.key === next?.key &&
            registered?.element === next?.element
          ) {
            return
          }
          release?.()
          registered = next
          release = next?.handle.registerTrigger(next.key, next.element)
        }
        const part = use(
          instance,
          'trigger',
          () => life?.tag?.() ?? tags.trigger,
          (value) => {
            element = value
            register()
            life?.ref?.(value)
          },
          !bindFirst,
        )
        onUpdated(register)
        onBeforeUnmount(() => release?.())
        const life: ReturnType<PartLife> = lives.trigger?.(instance(), props, attrs, () => element)
        return () => {
          const inner = (props.render as { props?: Props } | undefined)?.props
          const given = life?.props
          const partKey = (key =
            given?.partKey ?? (props.id as string | undefined) ?? inner?.id ?? generated)
          return part(
            { ...(given ?? props), ...Object.fromEntries(instances), partKey },
            isServerRendering()
              ? (life?.attrs ?? attrs)
              : before(life?.attrs ?? attrs, 'click', prime),
            life?.children
              ? life.children(slots.default as Children)
              : withSlotState(slots.default as Children),
          )
        }
      },
    })

  const Portal = createPortalPart(
    tags,
    component,
    base.Portal.props,
    useInstance,
    !anchored,
    use,
    bound,
  )

  const checkWithin = () => {
    if (anchored && inject(WithinKey, null) !== 'positioner') {
      throw new Error(
        `Base UI: ${component}PositionerContext is missing. ` +
          `${component}Positioner parts must be placed within <${component}.Positioner>.`,
      )
    }
  }

  const Popup = defineComponent({
    name: `${component}Popup`,
    inheritAttrs: false,
    props: hiddenPopupProps
      ? Object.fromEntries(
          Object.entries(base.Popup.props).filter(([name]) => !hiddenPopupProps.includes(name)),
        )
      : base.Popup.props,
    setup(props: UsePartProps, { attrs, slots }) {
      const instance = useInstance()
      checkWithin()
      // The presses inside a nested portal reach this popup as they would through the component tree.
      usePopupBubbling(() => runtime(instance)?.reactTreeProps)
      let element: Element | undefined
      let life: ReturnType<PartLife> | undefined
      const part = use(
        instance,
        'popup',
        tags.popup,
        (value) => {
          element = value
          life?.style?.reset()
        },
        true,
        () => life?.style,
      )
      life = lives.popup?.(instance, props, attrs, () => element)
      const children = bound ? bound() : (slot: Children) => slot
      // After the part's own hooks, which bind the element the open completes on.
      const committed = () => runtime(instance)?.committed()
      onMounted(committed)
      onUpdated(committed)
      return () => {
        const own = life?.props ?? props
        return part(
          {
            ...own,
            initialFocus: focusTarget(own.initialFocus),
            finalFocus: focusTarget(own.finalFocus),
          },
          chain(life?.attrs ?? attrs, runtime(instance)?.reactTreeProps ?? null),
          children(withSlotState(slots.default as Children)),
        )
      }
    },
  })

  const Positioner =
    anchored &&
    kit!.Positioner(
      base,
      tags,
      component,
      lives,
      bound,
      inTree,
      rootNode,
      useInstance,
      withSlotState,
    )

  // A component's own Viewport part (its life) is the generic part, not the popup's wrapper.
  const Viewport =
    base.Viewport &&
    !lives.viewport &&
    defineComponent({
      name: `${component}Viewport`,
      inheritAttrs: false,
      props: base.Viewport.props,
      setup(props: UsePartProps, { attrs, slots }) {
        const instance = useInstance()
        checkWithin()
        if (anchored) return kit!.viewport(instance, tags, props, attrs, slots)
        const plain = use(instance, 'viewport', tags.viewport, undefined, true)
        return () => plain({ ...props }, attrs, slots.default as Children)
      },
    })

  // A title or description mounted again is a new element with a new id (`useBaseUiId` upstream).
  const label = (slot: string) => {
    const Base = base[slot.charAt(0).toUpperCase() + slot.slice(1)]
    return (
      Base &&
      defineComponent({
        name: Base.name,
        inheritAttrs: false,
        props: Base.props,
        setup(props: UsePartProps, { attrs, slots }) {
          const instance = useInstance()
          const id = `base-ui-${useId()}`
          const part = use(instance, slot, tags[slot])
          const life = lives[slot]?.(instance, props, attrs, () => undefined)
          return () => {
            const own = attrs.id ?? (props.render as { props?: Props } | undefined)?.props?.id
            return part(
              { ...props },
              own ? attrs : { ...attrs, id },
              life?.children
                ? life.children(slots.default as Children)
                : (slots.default as Children),
            )
          }
        },
      })
    )
  }
  const Title = label('title')
  const Description = label('description')

  return {
    ...base,
    ...(Title && { Title }),
    ...(Description && { Description }),
    ...(Trigger && { Trigger }),
    Portal,
    ...(Positioner && { Positioner }),
    Popup,
    ...(Viewport && { Viewport }),
  }
}

const cache = new WeakMap<Primitive, Record<string, unknown>>()

export type PopupParts<
  P extends Primitive,
  T,
  X = {},
  S = {},
  L extends Record<string, PartLife<any, any>> = {},
> = Omit<Parts<P, T, {}, L>, 'Root'> & {
  Root: new () => {
    $props: {} extends X
      ? InstanceType<Parts<P, T>['Root']>['$props']
      : Omit<InstanceType<Parts<P, T>['Root']>['$props'], keyof X> & X
    $slots: keyof S extends never ? { default?: (slot: { payload: any }) => VNode[] } : S
  }
}

/** The parts of a popup primitive, made once; `kit` is the anchored popups' (`anchoredPopupParts`). */
export function popupParts<
  P extends Primitive,
  const T extends Tags<P>,
  X = {},
  S = {},
  L extends Record<string, PartLife<any, any>> = {},
>(
  primitive: P,
  tags: T,
  component: string,
  provided: Record<string, Primitive> = {},
  options?: PopupPartsOptions<X, S, L>,
  kit?: PopupKit,
): PopupParts<P, T, X, S, L> {
  if (!cache.has(primitive)) {
    cache.set(
      primitive,
      createPopupParts(
        primitive,
        tags as Record<string, string>,
        component,
        provided,
        options,
        kit,
      ),
    )
  }
  return cache.get(primitive) as never
}

/**
 * The root as the components composing a popup's parts keep it: the members the popup stores of
 * the old renderer had, over the instance's runtime store. `read` and `use` follow every change of
 * the store.
 */
export interface PopupRootStore<Payload = unknown> {
  readonly state: Record<string, any>
  readonly context: Record<string, any>
  subscribe(listener: () => void): () => void
  setState(state: Record<string, any>): void
  notifyAll(): void
  update(changes: Record<string, any>): void
  set(key: string, value: unknown): void
  observe(key: string, listener: (value: any, oldValue: any) => void): () => void
  select(key: 'payload'): Payload | undefined
  select(key: string, ...args: unknown[]): any
  read(key: string, ...args: unknown[]): any
  use(key: string, ...args: (() => unknown)[]): ComputedRef<any>
  setOpen(open: boolean, details: any): void
  resetOnUnmount(): void
  clearPositioning(): void
}

const revisions = new WeakMap<object, ShallowRef<number>>()
const revisionOf = (store: { subscribe(listener: () => void): unknown }) => {
  let revision = revisions.get(store)
  if (!revision) {
    const made = (revision = shallowRef(0))
    if (!isServerRendering()) store.subscribe(() => void (made.value += 1))
    revisions.set(store, revision)
  }
  return revision
}
const everything = (state: Record<string, unknown>) => Object.keys(state).map((key) => state[key])
const stores = new WeakMap<object, PopupRootStore<any>>()

/** The root context hook of a popup primitive (`usePopoverRootContext` and its kin). */
export function popupRootContext<X = {}>(
  primitive: Primitive,
  component: string,
  extend?: (store: Props) => X,
) {
  function useRootContext(optional?: false): PopupRootStore<any> & X
  function useRootContext(optional: true): (PopupRootStore<any> & X) | undefined
  function useRootContext(optional?: boolean) {
    const instance = injectInstance(primitive)
    if (!instance) {
      if (optional) return undefined
      throw new Error(
        `Base UI: ${component}RootContext is missing. ` +
          `${component} parts must be placed within <${component}.Root>.`,
      )
    }
    let store = stores.get(instance)
    if (!store) {
      const live = () => (isServerRendering() ? undefined : (instance.api as Props).store)
      const select = (key: string, ...args: unknown[]) =>
        live()?.select(key, ...args) ?? (instance.state as Props)[key]
      const view: PopupRootStore<any> = {
        get state() {
          return live()?.state ?? instance.state
        },
        get context() {
          return live()?.context
        },
        subscribe: (listener) => live().subscribe(listener),
        setState: (next) => live().setState(next),
        notifyAll: () => live().setState({ ...live().state }),
        update: (changes) => live().update(changes),
        set: (key, value) => live().set(key, value),
        observe(key, listener) {
          let previous = select(key)
          listener(previous, previous)
          return live().subscribe(() => {
            const next = select(key)
            if (!Object.is(previous, next)) {
              const old = previous
              previous = next
              listener(next, old)
            }
          })
        },
        select,
        read(key, ...args) {
          const current = live()
          if (current) void revisionOf(current).value
          else void useOption(instance, everything).value
          return select(key, ...args)
        },
        use: (key, ...args) => computed(() => view.read(key, ...args.map((arg) => arg()))),
        setOpen: (open, details) => live().setOpen(open, details),
        resetOnUnmount: () => live().resetOnUnmount(),
        clearPositioning: () => live().clearPositioning(),
      }
      store = Object.assign(view, extend?.(view))
      stores.set(instance, store)
    }
    return store
  }
  return useRootContext
}

/** The positioner context hook of a popup primitive (`useTooltipPositionerContext` and its kin). */
export function popupPositionerContext(primitive: Primitive, component: string) {
  return () => {
    const instance = injectInstance(primitive)
    if (!instance || inject(WithinKey, null) !== 'positioner') {
      throw new Error(
        `Base UI: ${component}PositionerContext is missing. ` +
          `${component}Positioner parts must be placed within <${component}.Positioner>.`,
      )
    }
    const read = <T>(select: (state: any) => T) => {
      const value = useSelect(instance, select)
      return computed(() => value.value)
    }
    const side = read((state) => state.side)
    return {
      positionerStyles: read((state) => styleObject(state.positionerStyle)),
      arrowStyles: read((state) => styleObject(state.arrowStyle)),
      arrowRef: (_element: Element | null) => {},
      arrowUncentered: read((state) => state.arrowUncentered as boolean),
      side,
      align: read((state) => state.align),
      physicalSide: side,
      anchorHidden: read((state) => state.anchorHidden as boolean),
      isPositioned: read((state) => state.positionerStyle !== INITIAL_POSITIONER_STYLE),
      get context() {
        return (instance.api as Props).store.context.positioning
      },
      update: () => (instance.api as Props).store.context.positioning?.update?.(),
    }
  }
}

export { callAll, injectInstance, useSelect }
