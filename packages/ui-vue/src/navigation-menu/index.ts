/**
 * NavigationMenu on the popup parts of the generic renderer (`popupParts`, BN-493): the root and the
 * parts that need something of Vue (the item's key, the content moved into the viewport, the
 * viewport's inner element, the list's capture handlers), over `navigationMenuPrimitive`.
 */
import {
  Teleport,
  createTextVNode,
  defineComponent,
  h,
  inject,
  mergeProps,
  onBeforeUnmount,
  onMounted,
  onScopeDispose,
  onUpdated,
  provide,
  shallowRef,
  useId,
} from 'vue'
import type { InjectionKey } from 'vue'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import { navigationMenuPrimitive, navigationMenuTags } from '@hamur/ui-dom/navigation-menu'
import type { NavigationMenuRuntime } from '@hamur/ui-dom/navigation-menu'
import { withState } from '../listbox/lives'
import { usePopupBubbling } from '../portal-bubbling'
import {
  callAll,
  injectInstance,
  popupPositionerContext,
  popupRootContext,
  useSelect,
  WithinKey,
} from '../primitive-popup'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import { usePart } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { FloatingNode, useFloatingNodeId } from '../tree'

type Props = Record<string, any>

export interface NavigationMenuChangeEventDetails {
  reason: string
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

// Names

export const NavigationMenuTriggerDataAttributes = {
  /** Present when the popup is open and the item is active. */
  popupOpen: 'data-popup-open',
  /** Present when the trigger is pressed. */
  pressed: 'data-pressed',
} as const
export const NavigationMenuContentDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  startingStyle: 'data-starting-style',
  endingStyle: 'data-ending-style',
  /** The direction the content was activated from. */
  activationDirection: 'data-activation-direction',
} as const
export const NavigationMenuPopupDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  startingStyle: 'data-starting-style',
  endingStyle: 'data-ending-style',
  anchorHidden: 'data-anchor-hidden',
  side: 'data-side',
  align: 'data-align',
} as const
export const NavigationMenuPopupCssVariables = {
  popupWidth: '--popup-width',
  popupHeight: '--popup-height',
} as const
export const NavigationMenuPositionerDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  anchorHidden: 'data-anchor-hidden',
  side: 'data-side',
  align: 'data-align',
  instant: 'data-instant',
} as const
export const NavigationMenuPositionerCssVariables = {
  availableWidth: '--available-width',
  availableHeight: '--available-height',
  anchorWidth: '--anchor-width',
  anchorHeight: '--anchor-height',
  positionerWidth: '--positioner-width',
  positionerHeight: '--positioner-height',
  transformOrigin: '--transform-origin',
} as const
export const NavigationMenuLinkDataAttributes = { active: 'data-active' } as const
export const NavigationMenuIconDataAttributes = { popupOpen: 'data-popup-open' } as const
export const NavigationMenuBackdropDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  startingStyle: 'data-starting-style',
  endingStyle: 'data-ending-style',
} as const
export const NavigationMenuArrowDataAttributes = {
  open: 'data-open',
  closed: 'data-closed',
  side: 'data-side',
  align: 'data-align',
  uncentered: 'data-uncentered',
} as const

// Contexts

const OUTSIDE =
  'Base UI: NavigationMenuRootContext is missing. Navigation Menu parts must be placed within <NavigationMenu.Root>.'

/** What an item gives its trigger, icon and content: the value they are keyed by. */
const ItemKey: InjectionKey<{ readonly value: unknown }> = Symbol('NavigationMenuItem')

function useItem() {
  const item = inject(ItemKey, undefined)
  if (!item) {
    throw new Error(
      'Base UI: NavigationMenuItem parts must be used within a <NavigationMenu.Item>.',
    )
  }
  return item
}

function useInstance() {
  const instance = injectInstance(navigationMenuPrimitive)
  if (!instance) throw new Error(OUTSIDE)
  return instance
}

const rootStore = popupRootContext(navigationMenuPrimitive, 'NavigationMenu')

/** The nearest root: the popup root view, and the state a component reads of it. */
export interface NavigationMenuRootContext {
  readonly store: ReturnType<typeof rootStore>
  readonly open: boolean
  readonly value: any
  readonly mounted: boolean
  readonly transitionStatus: 'starting' | 'ending' | undefined
  readonly activationDirection: 'left' | 'right' | 'up' | 'down' | null
  readonly nested: boolean
  readonly delay: number
  readonly closeDelay: number
  readonly orientation: 'horizontal' | 'vertical'
  readonly viewportInert: boolean
  readonly popupElement: HTMLElement | null
  readonly positionerElement: HTMLElement | null
  setValue(value: any, eventDetails: any): void
}

export function useNavigationMenuRootContext(optional?: false): NavigationMenuRootContext
export function useNavigationMenuRootContext(optional: true): NavigationMenuRootContext | undefined
export function useNavigationMenuRootContext(optional?: boolean) {
  const instance = injectInstance(navigationMenuPrimitive)
  if (!instance) {
    if (optional) return undefined
    throw new Error(OUTSIDE)
  }
  const store = rootStore()
  const open = useSelect(instance, (state) => state.open as boolean)
  const mounted = useSelect(instance, (state) => state.mounted as boolean)
  const transitionStatus = useSelect(instance, (state) => state.transitionStatus)
  const value = useSelect(instance, (state) => state.value.value)
  const direction = useSelect(instance, (state) => state.activationDirection ?? null)
  const inert = useSelect(instance, (state) => state.viewportInert as boolean)
  const nested = useSelect(instance, (state) => state.nested as boolean)
  const options = () => instance.options as Props
  const context: NavigationMenuRootContext = {
    store,
    get open() {
      return open.value
    },
    get value() {
      return value.value
    },
    get mounted() {
      return mounted.value
    },
    get transitionStatus() {
      return transitionStatus.value
    },
    get activationDirection() {
      return open.value ? direction.value : null
    },
    get nested() {
      return nested.value
    },
    get delay() {
      return options().delay
    },
    get closeDelay() {
      return options().closeDelay
    },
    get orientation() {
      return options().orientation
    },
    get viewportInert() {
      return inert.value
    },
    get popupElement() {
      return store.read('popupElement') ?? null
    },
    get positionerElement() {
      return store.read('positionerElement') ?? null
    },
    setValue: (next, details) => (instance.api as NavigationMenuRuntime).setValue(next, details),
  }
  return context
}

const positionerContext = popupPositionerContext(navigationMenuPrimitive, 'NavigationMenu')

export function useNavigationMenuPositionerContext(
  optional?: false,
): ReturnType<typeof positionerContext>
export function useNavigationMenuPositionerContext(
  optional: true,
): ReturnType<typeof positionerContext> | undefined
export function useNavigationMenuPositionerContext(optional?: boolean) {
  if (
    optional &&
    (!injectInstance(navigationMenuPrimitive) || inject(WithinKey, null) !== 'positioner')
  ) {
    return undefined
  }
  return positionerContext()
}

// Root

const callOnce = (attrs: Props, emitted: Set<string>, name: string, args: unknown[]) => {
  if (attrs[name] && !emitted.has(name)) {
    emitted.add(name)
    callAll(attrs[name], args)
  }
}

/** What the root adds to the popup root: its floating node, which its positioner and contents belong to. */
const rootExtra = (_props: Props, _attrs: Props, renderer: Props) => {
  renderer.nodeId = useFloatingNodeId(() => renderer.tree)
  return {}
}

const MODEL_ATTRS = new Set([
  'onUpdate:value',
  'onUpdate:valueOnce',
  'onValueChangeOnce',
  'onOpenChangeCompleteOnce',
])

const rootCapability: RootCapability = {
  props: {},
  outside: OUTSIDE,
  triggerOutside: OUTSIDE,
  tag: () => (injectInstance(navigationMenuPrimitive) ? 'div' : 'nav'),
  before(props, attrs) {
    const emitted = new Set<string>()
    return () => ({
      onValueChange(value: unknown, details: { isCanceled?: boolean }) {
        callAll(props.onValueChange, [value, details])
        callOnce(attrs, emitted, 'onValueChangeOnce', [value, details])
        if (!details?.isCanceled) {
          callAll(attrs['onUpdate:value'], [value])
          callOnce(attrs, emitted, 'onUpdate:valueOnce', [value])
        }
      },
    })
  },
  setup: (instance) => ({
    attrs: (attrs) =>
      Object.fromEntries(Object.entries(attrs).filter(([name]) => !MODEL_ATTRS.has(name))),
    after: () => [],
    // The default slot takes the state's members and `state`, as it always took the state.
    wrap: (children) => (slot) => [
      h(
        FloatingNode,
        { id: (instance.options as Props).renderer?.nodeId },
        () => children?.({ ...slot.state, state: slot.state }) ?? [],
      ),
    ],
  }),
}

// Lives

/** `props` with the item's value as the part's key, read on each render. */
const keyedProps = (props: Props, item: { readonly value: unknown }) => ({
  ...props,
  partKey: item.value,
})

const stateful: PartLife = () => ({
  children: (slot) => slot && (withState(slot as never) as never),
})

const itemLife: PartLife = (_instance, props) => {
  const generated = `base-ui-${useId()}`
  const item = {
    get value() {
      return props.value ?? generated
    },
  }
  provide(ItemKey, item)
  return {
    get props() {
      return keyedProps(props, item)
    },
  }
}
itemLife.props = { value: { type: null, default: undefined } }

const triggerLife: PartLife = (_instance, props, attrs) => {
  const item = useItem()
  return {
    get props() {
      return keyedProps(props, item)
    },
    // The popup trigger declares `id`, so it reaches the element from here.
    get attrs() {
      return props.id === undefined ? attrs : { ...attrs, id: props.id }
    },
  }
}

const iconLife: PartLife = (_instance, props) => {
  const item = useItem()
  return {
    get props() {
      return keyedProps(props, item)
    },
    children: (slot) => (slot ? withState(slot as never) : () => [createTextVNode('▼')]) as never,
  }
}

const arrowLife: PartLife = () => {
  if (inject(WithinKey, null) !== 'positioner') {
    throw new Error(
      'Base UI: NavigationMenuPositionerContext is missing. ' +
        'NavigationMenuPositioner parts must be placed within <NavigationMenu.Positioner>.',
    )
  }
  return { children: (slot) => slot && (withState(slot as never) as never) }
}

const CAPTURED = ['Mousedown', 'Pointerdown', 'Mouseup', 'Touchend', 'Touchmove', 'Click']

/** The list's dismissal runs in the capture phase, which a slot's events do not. */
const listLife: PartLife = (instance, _props, attrs) => {
  const own: Props = {}
  for (const name of CAPTURED) {
    own[`on${name}Capture`] = (event: Event) =>
      (awakeApi(instance) as NavigationMenuRuntime | null)?.listCapture(name.toLowerCase(), event)
  }
  // A press inside a portal below the list (a dialog in a content) counts as inside it.
  usePopupBubbling(() => own)
  return {
    get attrs() {
      return mergeProps(own, attrs)
    },
    children: (slot) => slot && (withState(slot as never) as never),
  }
}

const parts = anchoredPopupParts(
  navigationMenuPrimitive,
  navigationMenuTags,
  'NavigationMenu',
  {},
  {
    root: rootExtra,
    capability: rootCapability,
    lives: {
      list: listLife,
      item: itemLife,
      trigger: triggerLife,
      icon: iconLife,
      link: stateful,
      backdrop: stateful,
      arrow: arrowLife,
    },
    rootNode: true,
    stateSlots: true,
  },
)

// Content and Viewport

const elementProps = {
  className: { type: null, default: undefined },
  style: { type: null, default: undefined },
  render: { type: null, default: undefined },
}

/**
 * The content of an item: rendered while its content is mounted (or `keepMounted`), moved into the
 * viewport's element; a kept content renders in place, hidden, until a viewport exists.
 */
const NavigationMenuContent = /* @__PURE__ */ defineComponent({
  name: 'NavigationMenuContent',
  inheritAttrs: false,
  props: {
    ...elementProps,
    keepMounted: { type: Boolean, default: false },
  },
  setup(props: Props, { attrs, slots, expose }) {
    const instance = useInstance()
    const item = useItem()
    const mounted = useSelect(instance, (state) => state.contentMounted.has(item.value) as boolean)
    const target = shallowRef<Element | null>(null)
    let element: Element | undefined
    expose({
      get $el() {
        return element ?? null
      },
    })
    const part = usePart(
      instance,
      'content',
      'div',
      (value) => {
        element = value
      },
      true,
    )
    const read = () => {
      target.value = (awakeApi(instance) as NavigationMenuRuntime | null)?.viewportTarget() ?? null
    }
    let subscribed: NavigationMenuRuntime | undefined
    let unsubscribe: (() => void) | undefined
    const connect = () => {
      const api = awakeApi(instance) as NavigationMenuRuntime | null
      if (api && api !== subscribed) {
        unsubscribe?.()
        subscribed = api
        unsubscribe = api.subscribeViewport(read)
      }
      read()
    }
    onMounted(connect)
    onUpdated(connect)
    onBeforeUnmount(() => unsubscribe?.())
    return () => {
      const node = part(
        { ...props, partKey: item.value },
        attrs,
        slots.default && (withState(slots.default as never) as never),
      )
      if (!mounted.value && !props.keepMounted) return null
      const api = awakeApi(instance) as NavigationMenuRuntime | null
      if (props.keepMounted && !target.value && !api?.viewportSeen()) return node
      return target.value && node ? h(Teleport, { to: target.value }, [node]) : null
    }
  },
})

/**
 * The clipping viewport of the current content. Without a positioner it is inline, and the
 * contents move into an inner element.
 */
const NavigationMenuViewport = /* @__PURE__ */ defineComponent({
  name: 'NavigationMenuViewport',
  inheritAttrs: false,
  props: { ...elementProps, id: { type: String, default: undefined } },
  setup(props: Props, { attrs, slots, expose }) {
    const instance = useInstance()
    const positioned = inject(WithinKey, null) === 'positioner'
    const generated = `base-ui-${useId()}`
    let element: Element | undefined
    expose({
      get $el() {
        return element ?? null
      },
    })
    const part = usePart(
      instance,
      'viewport',
      'div',
      (value) => {
        element = value
      },
      true,
    )
    // The runtime clears the inert state inside `flushSync` and moves focus into the viewport at
    // once; Vue has no synchronous commit, so the attribute follows the state as it changes.
    const stop = instance.watch((tracker) => {
      const { viewportInert, positioned: placed } = instance.view(tracker).state
      element?.toggleAttribute('inert', Boolean(viewportInert) && !placed)
    })
    onScopeDispose(stop)
    const setTarget = (value: unknown) =>
      (awakeApi(instance) as NavigationMenuRuntime | null)?.setViewportTarget(
        value as HTMLElement | null,
      )
    return () =>
      part(
        { ...props },
        { ...attrs, id: props.id ?? attrs.id ?? generated },
        positioned
          ? (slots.default as never)
          : () => [h('div', { ref: setTarget }, slots.default?.())],
      )
  },
})

export const NavigationMenuRoot = parts.Root
export const NavigationMenuList = parts.List
export const NavigationMenuItem = parts.Item
export const NavigationMenuTrigger = parts.Trigger
export const NavigationMenuIcon = parts.Icon
export const NavigationMenuLink = parts.Link
export const NavigationMenuPortal = parts.Portal
export const NavigationMenuPositioner = parts.Positioner
export const NavigationMenuPopup = parts.Popup
export const NavigationMenuArrow = parts.Arrow
export const NavigationMenuBackdrop = parts.Backdrop
export { NavigationMenuContent, NavigationMenuViewport }

export const NavigationMenu = {
  Root: NavigationMenuRoot,
  List: NavigationMenuList,
  Item: NavigationMenuItem,
  Trigger: NavigationMenuTrigger,
  Content: NavigationMenuContent,
  Link: NavigationMenuLink,
  Icon: NavigationMenuIcon,
  Portal: NavigationMenuPortal,
  Positioner: NavigationMenuPositioner,
  Viewport: NavigationMenuViewport,
  Backdrop: NavigationMenuBackdrop,
  Popup: NavigationMenuPopup,
  Arrow: NavigationMenuArrow,
}
