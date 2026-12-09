import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, ResolvedOptions, StateView } from '@hamur/ui-core/primitive/index'
import { createDelayGroup, setDelayGroupDelay } from './popups/delayGroup'
import type { DelayGroup } from './popups/delayGroup'
import { retainedRuntime } from './popups/popupRuntime'
import type { PopupRenderer } from './popups/popupRuntime'
import {
  on,
  openAttrs,
  placedAttrs,
  popupRuntimeState,
  positionerProps,
  starting,
  transitionAttrs,
  popupPrimitiveAsleep,
} from './popups/popupSlots'
import { AnchoredHandle } from './popups/anchoredHandle'
import { createTooltipRuntime } from './popups/tooltipRuntime'
import type { TooltipRuntime } from './popups/tooltipRuntime'
import type { PartTree } from '@hamur/ui-core/primitive/index'
const value = <T>() => /* @__PURE__ */ opt.value<T>()

const tooltipOptions = /* @__PURE__ */ defineOptions({
  open: value<boolean | undefined>(),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  actionsRef: value<{ current: unknown } | undefined>(),
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  disableHoverablePopup: /* @__PURE__ */ opt.boolean({
    default: false,
  }),
  trackCursorAxis: /* @__PURE__ */ opt.value<'none' | 'x' | 'y' | 'both'>({
    default: 'none',
  }),
  triggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  defaultTriggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  handle: value<TooltipHandle<any> | undefined>(),
  /** What the renderer gives the popup layer (`flushSync`, the enclosing floating tree, the direction). */
  renderer: /* @__PURE__ */ opt.value<PopupRenderer | undefined>({ internal: true }),
})

type Options = ResolvedOptions<typeof tooltipOptions>

export const tooltipState = (options: Options) =>
  popupRuntimeState(
    !options.disabled && Boolean(options.open ?? options.defaultOpen),
    options,
    'top',
  )

type View = StateView<ReturnType<typeof tooltipState>>
type Props = Record<string, any>

const owns = (state: View, key: unknown) => state.activeTrigger.is(key) && state.open
const runtimeOf = (api: unknown) => api as TooltipRuntime
const event = (type: string) => (e: Event, part: { api: unknown; el: Element; props: Props }) =>
  runtimeOf(part.api).triggerEvent(type, e, part.el, part.props)

/**
 * Tooltip.Provider as a primitive: a root with no element whose api is the delay group its
 * tooltips share. Each `Tooltip.Trigger` passes the nearest provider's instance as `provider`.
 */
export const tooltipProviderPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'tooltip-provider',
  options: /* @__PURE__ */ defineOptions({
    delay: value<number | undefined>(),
    closeDelay: value<number | undefined>(),
    timeout: /* @__PURE__ */ opt.number({ default: 400 }),
  }),
  api: (context) => {
    const read = () => context.options as { delay?: number; closeDelay?: number; timeout: number }
    const group = createDelayGroup({ open: read().delay, close: read().closeDelay }, read().timeout)
    const stop = context.instance.watch((tracker) => {
      const o = context.instance.view(tracker).options as ReturnType<typeof read>
      group.timeoutMs = o.timeout
      setDelayGroupDelay(group, { open: o.delay, close: o.closeDelay })
    })
    context.own(() => {
      stop()
      group.timeout.clear()
    })
    return group
  },
})

/** The provider's delay group, `undefined` without one. */
export const tooltipGroupOf = (provider: AnyInstance | null | undefined) =>
  (provider?.api as DelayGroup | undefined) ?? undefined

/**
 * Tooltip as a primitive on the popup layer (01 · The primitive, Popup layer; BN-479). The
 * runtime (`popups/tooltipRuntime.ts`) keeps Tooltip's store and runs the layer's open path,
 * the hover and focus opening, the delay group, the cursor tracking and the dismissal; the slots
 * render the kernel state it mirrors. The portal and the detached triggers are the `popup`
 * capability, without a floating tree node.
 */
export const tooltipPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'tooltip',
  options: tooltipOptions,
  uses: [
    {
      name: 'popup',
      capability: {
        name: 'popup',
        slots: ['portal'],
        portal: 'portal',
        handle: 'handle',
        tree: false,
      },
    },
  ],
  state: tooltipState,
  asleep: popupPrimitiveAsleep,
  api: /* @__PURE__ */ retainedRuntime(createTooltipRuntime),
  slots: (slot) => ({
    trigger: slot({
      props: {
        key: /* @__PURE__ */ opt.id(),
        handle: /* @__PURE__ */ opt.value(),
        payload: /* @__PURE__ */ opt.value(),
        disabled: /* @__PURE__ */ opt.boolean({ default: false }),
        delay: /* @__PURE__ */ opt.value<number>(),
        closeOnClick: /* @__PURE__ */ opt.boolean({ default: true }),
        closeDelay: /* @__PURE__ */ opt.value<number>(),
        /** The nearest `Tooltip.Provider`'s instance. */
        provider: /* @__PURE__ */ opt.value<AnyInstance | null>({ internal: true }),
      },
      attrs: {
        id: (_, __, props) => props.key,
        'data-trigger-disabled': (_, options, props) => on(props.disabled || options.disabled),
        'data-base-ui-tooltip-trigger': (_, options, props) =>
          props.disabled || options.disabled ? undefined : '',
        'data-popup-open': (state, _, props) => on(owns(state, props.key)),
      },
      on: {
        pointerdown: event('pointerdown'),
        pointerenter: event('pointerenter'),
        mouseenter: event('mouseenter'),
        mouseleave: event('mouseleave'),
        mousemove: event('mousemove'),
        focus: event('focus'),
        blur: event('blur'),
        keydown: event('keydown'),
        click: event('click'),
      },
      bind: (el, part) => runtimeOf(part.api).bindTrigger(el as HTMLElement, part),
      state: (state, _, props) => ({ open: owns(state, props.key) }),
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
        style: (state, options) =>
          `${state.positionerStyle}${
            !state.open || options.trackCursorAxis === 'both' || options.disableHoverablePopup
              ? 'pointer-events: none;'
              : ''
          }${starting(state)}`,
        ...openAttrs,
        'data-anchor-hidden': (state) => on(state.anchorHidden),
        ...placedAttrs,
        'data-instant': (state, options) =>
          options.trackCursorAxis !== 'none' ? 'tracking-cursor' : state.instant,
      },
      bind: (el, part) => runtimeOf(part.api).bindPositioner(el as HTMLElement, part),
      state: (state, options) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        anchorHidden: state.anchorHidden,
        instant: options.trackCursorAxis !== 'none' ? 'tracking-cursor' : state.instant,
      }),
    }),
    popup: slot({
      attrs: {
        tabindex: '-1',
        'data-base-ui-focusable': '',
        style: starting,
        ...openAttrs,
        ...transitionAttrs,
        ...placedAttrs,
        'data-instant': (state) => state.instant,
      },
      on: {
        keydown: (e, part) => runtimeOf(part.api).popupEvent('keydown', e),
        pointerdown: (e, part) => runtimeOf(part.api).popupEvent('pointerdown', e),
        mousedown: (e, part) => runtimeOf(part.api).popupEvent('mousedown', e),
      },
      bind: (el, part) => runtimeOf(part.api).bindPopup(el as HTMLElement, part),
      state: (state) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        instant: state.instant,
        transitionStatus: state.transitionStatus,
      }),
    }),
    arrow: slot({
      attrs: {
        'aria-hidden': 'true',
        style: (state) => state.arrowStyle,
        ...openAttrs,
        ...placedAttrs,
        'data-uncentered': (state) => on(state.arrowUncentered),
        'data-instant': (state) => state.instant,
      },
      bind: (el, part) => runtimeOf(part.api).bindArrow(el, part),
      state: (state) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        uncentered: state.arrowUncentered,
        instant: state.instant,
      }),
    }),
    viewport: slot({
      attrs: {
        'data-activation-direction': (state) => state.activationDirection,
        'data-transitioning': (state) => on(state.transitioning),
        'data-instant': (state) => state.instant,
      },
      bind: (el, part) => runtimeOf(part.api).bindViewport(el as HTMLElement, part),
      state: (state) => ({
        activationDirection: state.activationDirection,
        transitioning: state.transitioning,
        instant: state.instant,
      }),
    }),
  }),
})

/** The element each part renders as; the portal's node is the renderer's. */
export const tooltipTags = {
  trigger: 'button',
  portal: 'div',
  positioner: 'div',
  popup: 'div',
  arrow: 'div',
  viewport: 'div',
} as const

/** Tooltip.Provider renders no element. */
export const tooltipProviderTags = {} as const

/**
 * Controls a Tooltip imperatively and associates detached `Tooltip.Trigger` components with a
 * `Tooltip.Root`. Create one with `Tooltip.createHandle()` and pass it to the `handle` prop of the
 * root and of any triggers rendered outside of it.
 *
 * The imperative methods take effect only while a root using this handle is mounted; calls made
 * before a root attaches (or after it unmounts) are ignored.
 */
export class TooltipHandle<Payload = unknown> extends AnchoredHandle {
  declare readonly '~payload'?: Payload

  constructor() {
    super('Tooltip')
  }

  /**
   * Opens the tooltip and associates it with the trigger with the given id.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   *
   * @param triggerId ID of the trigger to associate with the tooltip. The trigger must be a matching
   * `Tooltip.Trigger` with this handle passed as a prop.
   */
  open(triggerId: string) {
    this.openByTrigger(triggerId)
  }

  /**
   * Closes the tooltip.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   */
  close() {
    this.closePopup()
  }

  /**
   * Whether the tooltip is currently open. Returns `false` while no root is attached to the handle.
   */
  get isOpen() {
    return this.attachedStore?.select('open') ?? false
  }
}

/**
 * Creates a new handle to connect a Tooltip.Root with detached Tooltip.Trigger components.
 */
export function createTooltipHandle<Payload>(): TooltipHandle<Payload> {
  return new TooltipHandle<Payload>()
}

export const tooltipTree: PartTree = {
  component: 'Tooltip',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Trigger', children: ['Open'] },
      {
        part: 'Portal',
        when: '!inPlace',
        bind: { keepMounted: 'keepMounted' },
        children: [
          {
            part: 'Positioner',
            keep: true,
            children: [{ part: 'Popup', children: [{ part: 'Arrow' }, 'Tip'] }],
          },
        ],
      },
    ],
  },
}
