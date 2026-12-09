import { definePrimitive, defineOptions, opt } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions, StateView } from '@hamur/ui-core/primitive/index'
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
import { createPreviewCardRuntime } from './popups/previewCardRuntime'
import type { PreviewCardRuntime } from './popups/previewCardRuntime'
import { AnchoredHandle } from './popups/anchoredHandle'
import type { PartTree } from '@hamur/ui-core/primitive/index'
const value = <T>() => /* @__PURE__ */ opt.value<T>()

const previewCardOptions = /* @__PURE__ */ defineOptions({
  open: value<boolean | undefined>(),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  actionsRef: value<{ current: unknown } | undefined>(),
  triggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  defaultTriggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  handle: value<PreviewCardHandle<any> | undefined>(),
  /** What the renderer gives the popup layer (`flushSync`, the enclosing floating tree, the direction). */
  renderer: /* @__PURE__ */ opt.value<PopupRenderer | undefined>({ internal: true }),
})

type Options = ResolvedOptions<typeof previewCardOptions>

export const previewCardState = (options: Options) =>
  popupRuntimeState(Boolean(options.open ?? options.defaultOpen), options)

type View = StateView<ReturnType<typeof previewCardState>>

const owns = (state: View, key: unknown) => state.activeTrigger.is(key) && state.open
const runtimeOf = (api: unknown) => api as PreviewCardRuntime
const event =
  (type: string) => (e: Event, part: { api: unknown; el: Element; props: Record<string, any> }) =>
    runtimeOf(part.api).triggerEvent(type, e, part.el, part.props)

/**
 * Preview Card as a primitive on the popup layer (01 · The primitive, Popup layer; BN-479). The
 * runtime (`popups/previewCardRuntime.ts`) keeps Preview Card's store and runs the layer's open
 * path, the hover and focus opening, the dismissal and the `inline` anchoring; the slots render
 * the kernel state it mirrors. The portal, the floating tree node and the detached triggers are
 * the `popup` capability.
 */
export const previewCardPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'preview-card',
  options: previewCardOptions,
  uses: [
    {
      name: 'popup',
      capability: { name: 'popup', slots: ['portal'], portal: 'portal', handle: 'handle' },
    },
  ],
  state: previewCardState,
  asleep: popupPrimitiveAsleep,
  api: /* @__PURE__ */ retainedRuntime(createPreviewCardRuntime),
  slots: (slot) => ({
    trigger: slot({
      props: {
        key: /* @__PURE__ */ opt.id(),
        handle: /* @__PURE__ */ opt.value(),
        payload: /* @__PURE__ */ opt.value(),
        delay: /* @__PURE__ */ opt.value<number>(),
        closeDelay: /* @__PURE__ */ opt.value<number>(),
      },
      attrs: {
        id: (_, __, props) => props.key,
        'data-popup-open': (state, _, props) => on(owns(state, props.key)),
      },
      on: {
        pointerdown: event('pointerdown'),
        pointerenter: event('pointerenter'),
        mouseenter: event('mouseenter'),
        mousemove: event('mousemove'),
        mouseleave: event('mouseleave'),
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
        instant: state.instant,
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
      },
      bind: (el, part) => runtimeOf(part.api).bindArrow(el, part),
      state: (state) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        uncentered: state.arrowUncentered,
      }),
    }),
    backdrop: slot({
      attrs: {
        role: 'presentation',
        hidden: (state) => on(!state.mounted),
        style: 'pointer-events: none;user-select: none;-webkit-user-select: none;',
        ...openAttrs,
        ...transitionAttrs,
      },
      state: (state) => ({ open: state.open, transitionStatus: state.transitionStatus }),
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
export const previewCardTags = {
  trigger: 'a',
  portal: 'div',
  positioner: 'div',
  popup: 'div',
  arrow: 'div',
  backdrop: 'div',
  viewport: 'div',
} as const

/**
 * Controls a PreviewCard imperatively and associates detached `PreviewCard.Trigger` components with
 * a `PreviewCard.Root`. Create one with `PreviewCard.createHandle()` and pass it to the `handle`
 * prop of the root and of any triggers rendered outside of it.
 *
 * The imperative methods take effect only while a root using this handle is mounted; calls made
 * before a root attaches (or after it unmounts) are ignored.
 */
export class PreviewCardHandle<Payload = unknown> extends AnchoredHandle {
  declare readonly '~payload'?: Payload

  constructor() {
    super('PreviewCard')
  }

  /**
   * Opens the preview card and associates it with the trigger with the given id.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   *
   * @param triggerId ID of the trigger to associate with the preview card. The trigger must be a
   * matching `PreviewCard.Trigger` with this handle passed as a prop.
   */
  open(triggerId: string) {
    this.openByTrigger(triggerId)
  }

  /**
   * Closes the preview card.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   */
  close() {
    this.closePopup()
  }

  /**
   * Whether the preview card is currently open. Returns `false` while no root is attached to the handle.
   */
  get isOpen() {
    return this.attachedStore?.select('open') ?? false
  }
}

/**
 * Creates a new handle to connect a PreviewCard.Root with detached PreviewCard.Trigger components.
 */
export function createPreviewCardHandle<Payload>(): PreviewCardHandle<Payload> {
  return new PreviewCardHandle<Payload>()
}

export const previewCardTree: PartTree = {
  component: 'PreviewCard',
  root: {
    part: 'Root',
    options: true,
    children: [
      { part: 'Trigger', props: { href: '#' }, children: ['Open'] },
      {
        part: 'Portal',
        when: '!inPlace',
        bind: { keepMounted: 'keepMounted' },
        children: [
          { part: 'Backdrop' },
          {
            part: 'Positioner',
            keep: true,
            children: [{ part: 'Popup', children: [{ part: 'Arrow' }, 'Card'] }],
          },
        ],
      },
    ],
  },
}
