import { NAVIGATION_MENU_TRIGGER_IDENTIFIER } from '@hamur/ui-core'
import { definePrimitive, defineOptions, keyed, opt, ref } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions, StateView } from '@hamur/ui-core/primitive/index'
import { createNavigationMenuRuntime } from './popups/navigationMenuRuntime'
import type { NavigationMenuRenderer, NavigationMenuRuntime } from './popups/navigationMenuRuntime'
import { retainedRuntime } from './popups/popupRuntime'
import {
  on,
  openAttrs,
  placedAttrs,
  popupRuntimeState,
  positionerProps,
  starting,
  transitionAttrs,
} from './popups/popupSlots'
import type { PartTree } from '@hamur/ui-core/primitive/index'

export * from './navigation-menu-size'
export type { NavigationMenuRenderer, NavigationMenuRuntime } from './popups/navigationMenuRuntime'
const value = <T>() => /* @__PURE__ */ opt.value<T>()

const navigationMenuOptions = /* @__PURE__ */ defineOptions({
  value: value<unknown>(),
  defaultValue: value<unknown>(),
  onValueChange: /* @__PURE__ */ opt.callback<(value: any, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  actionsRef: value<{ current: unknown } | undefined>(),
  delay: /* @__PURE__ */ opt.number({ default: 50 }),
  closeDelay: /* @__PURE__ */ opt.number({ default: 50 }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
    default: 'horizontal',
  }),
  /** What the renderer gives the popup layer, and the navigation menu this one is nested in. */
  renderer: value<NavigationMenuRenderer | undefined>(),
})

type Options = ResolvedOptions<typeof navigationMenuOptions>

const initialValue = (options: Options) => options.value ?? options.defaultValue ?? null

export const navigationMenuState = (options: Options) => ({
  ...popupRuntimeState(initialValue(options) != null, {}),
  // A menu open from the start shows without its transition (the runtime's `instant`), on the
  // server too, where an in-place Positioner is written.
  instant: initialValue(options) != null ? '' : undefined,
  /** The value of the open item, read per item as `.is(key)`. */
  value: keyed<unknown>(initialValue(options)),
  /** Whether this root is nested in another navigation menu's content. */
  nested: options.renderer?.parent != null,
  activationDirection: null as string | null,
  viewportInert: false,
  /** Whether a positioner is rendered: a viewport without one is inline in a parent's content. */
  positioned: false,
  /**
   * The items whose content is mounted, entering, leaving or holds focus. An item open from the
   * start is mounted and entering in the first render, as the runtime writes it on building.
   */
  contentMounted: keyed<unknown>(initialValue(options) != null ? [initialValue(options)] : []),
  contentStarting: keyed<unknown>(initialValue(options) != null ? [initialValue(options)] : []),
  contentEnding: keyed<unknown>([]),
  contentFocused: keyed<unknown>([]),
})

type View = StateView<ReturnType<typeof navigationMenuState>>

const runtimeOf = (api: unknown) => api as NavigationMenuRuntime
const active = (state: View, key: unknown) => state.value.is(key) && state.open
const contentOpen = (state: View, key: unknown) => state.value.is(key) && state.mounted
const itemKey = () => /* @__PURE__ */ opt.value({ internal: true })

type TriggerProps = { key: unknown; disabled: boolean; nativeButton: boolean }
type ContentProps = { key: unknown; keepMounted: boolean }
type LinkProps = { active: boolean; closeOnClick: boolean }

const triggerEvents = [
  'pointerdown',
  'pointerenter',
  'mouseenter',
  'mouseleave',
  'mousemove',
  'mousedown',
  'keydown',
  'focus',
  'blur',
] as const
const triggerOn = Object.fromEntries(
  triggerEvents.map((type) => [
    type,
    (event: Event, part: any) => runtimeOf(part.api).triggerEvent(type, event, part.el),
  ]),
)
const groupOn = (handle: 'listEvent' | 'contentEvent') =>
  Object.fromEntries(
    ['keydown', 'focusin', 'focusout', 'pointerdown', 'mousedown'].map((type) => [
      type,
      (event: Event, part: any) =>
        runtimeOf(part.api)[handle](type, event, part.el, part.props.key),
    ]),
  )

/**
 * NavigationMenu as a primitive on the popup layer (01 · The primitive, Popup layer; BN-493). The
 * runtime (`popups/navigationMenuRuntime.ts`) holds the value and runs the popup layer's open path;
 * the slots render the kernel state it mirrors. An item's trigger, icon and content are keyed by
 * the item's value.
 */
export const navigationMenuPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'navigation-menu',
  options: navigationMenuOptions,
  uses: [
    {
      name: 'popup',
      capability: {
        name: 'popup',
        slots: ['portal'],
        portal: 'portal',
        nest: 'navigation-menu',
      },
    },
  ],
  state: navigationMenuState,
  asleep: (options: { value?: unknown; defaultValue?: unknown; actionsRef?: unknown }) =>
    (options.value ?? options.defaultValue) == null && options.actionsRef == null,
  api: /* @__PURE__ */ retainedRuntime(createNavigationMenuRuntime),
  slots: (slot) => ({
    root: slot({
      attrs: {
        'data-open': (state) => on(state.open),
        'data-nested': (state) => on(state.nested),
      },
      bind: (el, part) => runtimeOf(part.api).bindRoot(el as HTMLElement),
      state: (state) => ({ open: state.open, nested: state.nested }),
    }),
    list: slot({
      attrs: { 'data-open': (state) => on(state.open) },
      on: groupOn('listEvent'),
      bind: (el, part) => runtimeOf(part.api).bindList(el as HTMLElement, part),
      state: (state) => ({ open: state.open }),
    }),
    item: slot({ props: { key: itemKey() } }),
    trigger: slot({
      props: {
        key: itemKey(),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
      },
      attrs: {
        type: (_, __, props: TriggerProps) => (props.nativeButton ? 'button' : undefined),
        role: (_, __, props: TriggerProps) => (props.nativeButton ? undefined : 'button'),
        tabindex: '0',
        'aria-disabled': (_, __, props: TriggerProps) =>
          props.nativeButton ? String(props.disabled) : props.disabled ? 'true' : undefined,
        'aria-expanded': (state, _, props: TriggerProps) => String(active(state, props.key)),
        'aria-controls': /* @__PURE__ */ ref(
          'popup',
          undefined,
          (state: View, _: Options, props: TriggerProps) => active(state, props.key),
        ),
        [NAVIGATION_MENU_TRIGGER_IDENTIFIER]: '',
        'data-popup-open': (state, _, props: TriggerProps) => on(active(state, props.key)),
        'data-pressed': (state, _, props: TriggerProps) => on(active(state, props.key)),
        'data-disabled': (_, __, props: TriggerProps) => on(props.disabled),
      },
      on: triggerOn,
      press: (part, event) => runtimeOf(part.api).triggerEvent('click', event, part.el),
      bind: (el, part) => runtimeOf(part.api).bindTrigger(el as HTMLElement, part),
      state: (state, _, props: TriggerProps) => ({
        open: active(state, props.key),
        disabled: props.disabled,
      }),
    }),
    icon: slot({
      props: { key: itemKey() },
      attrs: {
        'aria-hidden': 'true',
        'data-popup-open': (state, _, props: { key: unknown }) => on(active(state, props.key)),
      },
      state: (state, _, props: { key: unknown }) => ({ open: active(state, props.key) }),
    }),
    content: slot({
      props: {
        key: itemKey(),
        keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
      },
      attrs: {
        hidden: (state, _, props: ContentProps) =>
          on(props.keepMounted && !state.contentMounted.has(props.key)),
        style: (state, _, props: ContentProps) =>
          !contentOpen(state, props.key) && state.contentMounted.has(props.key)
            ? 'position: absolute; top: 0px; left: 0px;'
            : '',
        inert: (state, _, props: ContentProps) =>
          on(
            !contentOpen(state, props.key) &&
              state.contentMounted.has(props.key) &&
              !state.contentFocused.has(props.key),
          ),
        'data-open': (state, _, props: ContentProps) => on(contentOpen(state, props.key)),
        'data-closed': (state, _, props: ContentProps) => on(!contentOpen(state, props.key)),
        'data-starting-style': (state, _, props: ContentProps) =>
          on(state.contentStarting.has(props.key)),
        'data-ending-style': (state, _, props: ContentProps) =>
          on(state.contentEnding.has(props.key)),
        'data-activation-direction': (state) => state.activationDirection ?? undefined,
      },
      on: groupOn('contentEvent'),
      bind: (el, part) => runtimeOf(part.api).bindContent(el as HTMLElement, part),
      state: (state, _, props: ContentProps) => ({
        open: contentOpen(state, props.key),
        transitionStatus: state.contentStarting.has(props.key)
          ? ('starting' as const)
          : state.contentEnding.has(props.key)
            ? ('ending' as const)
            : undefined,
        activationDirection: state.activationDirection as 'left' | 'right' | 'up' | 'down' | null,
      }),
    }),
    link: slot({
      props: {
        active: /* @__PURE__ */ opt.boolean({ default: false }),
        closeOnClick: /* @__PURE__ */ opt.boolean({ default: false }),
      },
      attrs: {
        'aria-current': (_, __, props: LinkProps) => (props.active ? 'page' : undefined),
        'data-active': (_, __, props: LinkProps) => on(props.active),
      },
      on: {
        click: (event, part) => runtimeOf(part.api).linkEvent('click', event, part.el, part.props),
        focus: (event, part) => runtimeOf(part.api).linkEvent('focus', event, part.el, part.props),
        blur: (event, part) => runtimeOf(part.api).linkEvent('blur', event, part.el, part.props),
      },
      bind: (el, part) => runtimeOf(part.api).bindLink(el as HTMLElement, part),
      state: (_, __, props: LinkProps) => ({ active: props.active }),
    }),
    portal: slot({
      props: {
        keepMounted: /* @__PURE__ */ opt.boolean({ default: false }),
        container: /* @__PURE__ */ opt.value(),
      },
      attrs: { 'data-base-ui-portal': '' },
      present: (state, _, props) => state.mounted || props.keepMounted,
      bind: (el, part) => runtimeOf(part.api).bindPortal(el as HTMLElement, part),
    }),
    positioner: slot({
      props: /* @__PURE__ */ positionerProps(),
      attrs: {
        role: 'presentation',
        hidden: (state) => on(!state.mounted),
        style: (state) =>
          `${state.positionerStyle}${state.open ? '' : 'pointer-events: none;'}${starting(state)}`,
        ...openAttrs,
        'data-anchor-hidden': (state) => on(state.anchorHidden),
        ...placedAttrs,
        'data-instant': (state) => state.instant,
      },
      bind: (el, part) => runtimeOf(part.api).bindPositioner(el as HTMLElement, part),
      state: (state) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        anchorHidden: state.anchorHidden,
        instant: state.instant !== undefined,
      }),
    }),
    popup: slot({
      attrs: {
        tabindex: '-1',
        style: (state, options) => `${originStyle(state, options)}${starting(state)}`,
        ...openAttrs,
        ...transitionAttrs,
        ...placedAttrs,
        'data-anchor-hidden': (state) => on(state.anchorHidden),
      },
      bind: (el, part) => runtimeOf(part.api).bindPopup(el as HTMLElement, part),
      state: (state) => ({
        open: state.open,
        transitionStatus: state.transitionStatus,
        side: state.side,
        align: state.align,
        anchorHidden: state.anchorHidden,
      }),
    }),
    viewport: slot({
      attrs: {
        inert: (state) => on(state.viewportInert && !state.positioned),
      },
      on: {
        focusout: (event, part) => runtimeOf(part.api).viewportEvent('focusout', event, part.el),
      },
      bind: (el, part) => runtimeOf(part.api).bindViewport(el as HTMLElement, part),
    }),
    backdrop: slot({
      attrs: {
        role: 'presentation',
        hidden: (state) => on(!state.mounted),
        style: 'user-select: none; -webkit-user-select: none;',
        ...openAttrs,
        ...transitionAttrs,
      },
      state: (state) => ({ open: state.open, transitionStatus: state.transitionStatus }),
    }),
    arrow: slot({
      attrs: {
        'aria-hidden': 'true',
        style: (state) => `${state.arrowStyle}${starting(state)}`,
        ...openAttrs,
        ...placedAttrs,
        'data-uncentered': (state) => on(state.arrowUncentered),
      },
      bind: (el, part) => runtimeOf(part.api).bindArrow(el, part),
      state: (state) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        uncentered: state.arrowUncentered,
      }),
    }),
  }),
})

// The popup grows from its anchored corner when it sits above or to the left of the trigger.
function originStyle(state: View, options: Options) {
  const rtl = Boolean(options.renderer?.rtl)
  const side = state.side as string
  const physicalLeft = side === 'left' || (rtl ? side === 'inline-end' : side === 'inline-start')
  if (side !== 'top' && !physicalLeft) return ''
  return `position: absolute; ${side === 'top' ? 'bottom' : 'top'}: 0; ${physicalLeft ? 'right' : 'left'}: 0;`
}

/** The element each part renders as; the root is a `div` when nested, the portal's node the renderer's. */
export const navigationMenuTags = {
  root: 'nav',
  list: 'ul',
  item: 'li',
  trigger: 'button',
  icon: 'span',
  content: 'div',
  link: 'a',
  portal: 'div',
  positioner: 'div',
  popup: 'nav',
  viewport: 'div',
  backdrop: 'div',
  arrow: 'div',
} as const

export const navigationMenuTree: PartTree = {
  component: 'NavigationMenu',
  root: {
    part: 'Root',
    options: true,
    children: [
      {
        part: 'List',
        children: [
          {
            part: 'Item',
            props: { value: 'item-1' },
            children: [
              {
                part: 'Trigger',
                props: { disabled: false },
                children: ['item-1', { part: 'Icon' }],
              },
              {
                part: 'Content',
                bind: { keepMounted: 'keepMounted' },
                children: [{ part: 'Link', props: { href: '#item-1' }, children: ['item-1 link'] }],
              },
            ],
          },
          {
            part: 'Item',
            props: { value: 'item-2' },
            children: [
              {
                part: 'Trigger',
                bind: { disabled: 'triggerDisabled' },
                children: ['item-2', { part: 'Icon' }],
              },
              {
                part: 'Content',
                bind: { keepMounted: 'keepMounted' },
                children: [{ part: 'Link', props: { href: '#item-2' }, children: ['item-2 link'] }],
              },
            ],
          },
          {
            part: 'Item',
            children: [{ part: 'Link', props: { href: '#top', active: true }, children: ['Top'] }],
          },
        ],
      },
      {
        part: 'Portal',
        when: '!inPlace',
        bind: { keepMounted: 'keepMounted' },
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [{ part: 'Popup', children: [{ part: 'Arrow' }, { part: 'Viewport' }] }],
          },
        ],
      },
    ],
  },
}
