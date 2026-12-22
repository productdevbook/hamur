import { REASONS } from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt, ref } from '@hamur/ui-core/primitive/index'
import type { ResolvedOptions, StateView } from '@hamur/ui-core/primitive/index'
import { createPopoverRuntime } from './popups/popoverRuntime'
import type { PopoverRenderer, PopoverRuntime } from './popups/popoverRuntime'
import { retainedRuntime } from './popups/popupRuntime'
import { AnchoredHandle } from './popups/anchoredHandle'
import {
  buttonAttrs,
  buttonProps,
  on,
  openAttrs,
  placedAttrs,
  popupRoleAttrs,
  popupRuntimeState,
  positionerProps,
  starting,
  transitionAttrs,
  popupPrimitiveAsleep,
} from './popups/popupSlots'
import type { PartTree } from '@hamur/ui-core/primitive/index'

export type { PopoverRenderer } from './popups/popoverRuntime'
export { buttonAttrs, buttonProps } from './popups/popupSlots'
export type { ButtonProps } from './popups/popupSlots'
const value = <T>() => /* @__PURE__ */ opt.value<T>()

const popoverOptions = /* @__PURE__ */ defineOptions({
  open: /* @__PURE__ */ opt.value<boolean | undefined>({ schema: { type: 'boolean' } }),
  defaultOpen: /* @__PURE__ */ opt.boolean({ default: false }),
  onOpenChange: /* @__PURE__ */ opt.callback<(open: boolean, details: any) => void>(),
  onOpenChangeComplete: /* @__PURE__ */ opt.callback<(open: boolean) => void>(),
  actionsRef: value<{ current: unknown } | undefined>(),
  modal: /* @__PURE__ */ opt.value<boolean | 'trap-focus'>({ default: false }),
  announce: /* @__PURE__ */ opt.boolean({ default: false }),
  triggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  defaultTriggerId: /* @__PURE__ */ opt.id({ nullable: true }),
  handle: value<PopoverHandle<any> | undefined>(),
  /** What the renderer gives the popup layer (`flushSync`, the floating tree, the direction). */
  renderer: value<PopoverRenderer | undefined>(),
})

type Options = ResolvedOptions<typeof popoverOptions>

export const popoverState = (options: Options) => ({
  ...popupRuntimeState(Boolean(options.open ?? options.defaultOpen), options),
  modal: false,
})

type View = StateView<ReturnType<typeof popoverState>>

// The key first: a trigger that is not the active one reads nothing else, so it does not render
// again when the popup opens and closes.
const owns = (state: View, key: unknown) => state.activeTrigger.is(key) && state.open
const runtimeOf = (api: unknown) => api as PopoverRuntime
const role = /* @__PURE__ */ popupRoleAttrs((options: Options) =>
  options.announce ? 'note' : 'dialog',
)

/**
 * Popover as a primitive on the popup layer (01 · The primitive, Popup layer; BN-442). The
 * runtime (`popups/popoverRuntime.ts`) keeps the store and runs the popup layer's open path; the
 * slots render the kernel state it mirrors. The portal, its container and the detached triggers
 * are the `popup` capability each renderer implements once.
 */
export const popoverPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'popover',
  options: popoverOptions,
  uses: [
    {
      name: 'popup',
      capability: { name: 'popup', slots: ['portal'], portal: 'portal', handle: 'handle' },
    },
  ],
  state: popoverState,
  // An announced popup's status region has to be in the page before the first press.
  asleep: (options) => !options.announce && popupPrimitiveAsleep(options),
  api: /* @__PURE__ */ retainedRuntime((kernel) =>
    createPopoverRuntime(kernel, { announce: (options) => options.announce }),
  ),
  // The api's type is not inferred through `retainedRuntime`: the member is checked on the runtime.
  agent: { actions: [{ call: 'setOpen' satisfies keyof PopoverRuntime as never, args: ['open'] }] },
  slots: (slot) => ({
    trigger: slot({
      props: {
        key: /* @__PURE__ */ opt.id(),
        ...buttonProps,
        openOnHover: /* @__PURE__ */ opt.boolean({ default: false }),
        delay: /* @__PURE__ */ opt.number({ default: 300 }),
        closeDelay: /* @__PURE__ */ opt.number({ default: 0 }),
        payload: /* @__PURE__ */ opt.value(),
        handle: /* @__PURE__ */ opt.value(),
      },
      attrs: {
        id: (_, __, props) => props.key,
        'data-base-ui-click-trigger': '',
        ...role.trigger,
        'aria-expanded': (state, _, props) => String(owns(state, props.key)),
        'aria-controls': /* @__PURE__ */ ref(
          'popup',
          undefined,
          (state: View, _: Options, props: { key: string }) =>
            owns(state, props.key) || (state.soleTrigger && state.open),
        ),
        'data-popup-open': (state, _, props) => on(owns(state, props.key)),
        'data-pressed': (state, _, props) =>
          on(owns(state, props.key) && state.reason === REASONS.triggerPress),
        'data-disabled': (_, __, props) => on(props.disabled),
        ...buttonAttrs,
      },
      on: {
        pointerdown: (event, part) =>
          runtimeOf(part.api).triggerEvent('pointerdown', event, part.el, part.props),
        pointerenter: (event, part) =>
          runtimeOf(part.api).triggerEvent('pointerenter', event, part.el, part.props),
        mouseenter: (event, part) =>
          runtimeOf(part.api).triggerEvent('mouseenter', event, part.el, part.props),
        mouseleave: (event, part) =>
          runtimeOf(part.api).triggerEvent('mouseleave', event, part.el, part.props),
        mousemove: (event, part) =>
          runtimeOf(part.api).triggerEvent('mousemove', event, part.el, part.props),
        mousedown: (event, part) =>
          runtimeOf(part.api).triggerEvent('mousedown', event, part.el, part.props),
        keydown: (event, part) =>
          runtimeOf(part.api).triggerEvent('keydown', event, part.el, part.props),
      },
      press: (part, event) => runtimeOf(part.api).triggerEvent('click', event, part.el, part.props),
      bind: (el, part) => runtimeOf(part.api).bindTrigger(el as HTMLElement, part),
      state: (state, _, props) => ({ disabled: props.disabled, open: owns(state, props.key) }),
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
      props: {
        initialFocus: /* @__PURE__ */ opt.value(),
        finalFocus: /* @__PURE__ */ opt.value(),
      },
      attrs: {
        ...role.popup,
        'aria-modal': (state) => (state.modal ? 'true' : undefined),
        tabindex: '-1',
        'data-base-ui-focusable': '',
        'aria-labelledby': /* @__PURE__ */ ref('title'),
        'aria-describedby': /* @__PURE__ */ ref('description'),
        style: starting,
        ...openAttrs,
        ...transitionAttrs,
        ...placedAttrs,
        'data-instant': (state) => state.instant,
      },
      on: {
        keydown: (event, part) => runtimeOf(part.api).popupEvent('keydown', event),
        pointerdown: (event, part) => runtimeOf(part.api).popupEvent('pointerdown', event),
        mousedown: (event, part) => runtimeOf(part.api).popupEvent('mousedown', event),
      },
      bind: (el, part) => runtimeOf(part.api).bindPopup(el as HTMLElement, part),
      state: (state) => ({
        open: state.open,
        side: state.side,
        align: state.align,
        transitionStatus: state.transitionStatus,
        instant: state.instant,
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
        style: (state) =>
          `${state.reason === REASONS.triggerHover ? 'pointer-events: none;' : ''}` +
          'user-select: none;-webkit-user-select: none;',
        ...openAttrs,
        ...transitionAttrs,
      },
      state: (state) => ({ open: state.open, transitionStatus: state.transitionStatus }),
    }),
    title: slot({}),
    description: slot({}),
    close: slot({
      props: buttonProps,
      attrs: buttonAttrs,
      press(part, event) {
        if (part.props.disabled) {
          event.preventDefault()
          return
        }
        runtimeOf(part.api).closePress(event)
      },
      bind: (_, part) => runtimeOf(part.api).bindClose(),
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

/** The element each part renders as; the portal's node and the guards are the renderer's. */
export const popoverTags = {
  trigger: 'button',
  portal: 'div',
  positioner: 'div',
  popup: 'div',
  arrow: 'div',
  backdrop: 'div',
  title: 'h2',
  description: 'p',
  close: 'button',
  viewport: 'div',
} as const

/**
 * Controls a Popover imperatively and associates detached `Popover.Trigger` components with a
 * `Popover.Root`. Create one with `Popover.createHandle()` and pass it to the `handle` prop of the
 * root and of any triggers rendered outside of it.
 *
 * The imperative methods take effect only while a root using this handle is mounted; calls made
 * before a root attaches (or after it unmounts) are ignored.
 */
export class PopoverHandle<Payload = unknown> extends AnchoredHandle {
  declare readonly '~payload'?: Payload

  constructor(componentName = 'Popover') {
    super(componentName)
  }

  /**
   * Opens the popover and associates it with the trigger with the given id.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   *
   * @param triggerId ID of the trigger to associate with the popover. The trigger must be a matching
   * `Popover.Trigger` with this handle passed as a prop.
   */
  open(triggerId: string) {
    this.openByTrigger(triggerId)
  }

  /**
   * Closes the popover.
   *
   * This method should only be called in an event handler or an effect (not during rendering).
   */
  close() {
    this.closePopup()
  }

  /**
   * Whether the popover is currently open. Returns `false` while no root is attached to the handle.
   */
  get isOpen() {
    return this.attachedStore?.select('open') ?? false
  }
}

/**
 * Creates a new handle to connect a Popover.Root with detached Popover.Trigger components.
 */
export function createPopoverHandle<Payload>(): PopoverHandle<Payload> {
  return new PopoverHandle<Payload>()
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const popoverDocs = {
  component: 'Popover',
  source: 'packages/ui-dom/src/popover.ts',
  parts: {
    Arrow: {
      slot: 'arrow',
      export: 'PopoverArrow',
      description:
        'Displays an element positioned against the popover anchor.\nRenders a `<div>` element.',
      attributes: {
        'data-open': 'Present when the popup is open.',
        'data-closed': 'Present when the popup is closed.',
        'data-side': 'Indicates which side the popup is positioned relative to the trigger.',
        'data-align': 'Indicates how the popup is aligned relative to specified side.',
        'data-uncentered': 'Present when the popover arrow is uncentered.',
      },
    },
    Backdrop: {
      slot: 'backdrop',
      export: 'PopoverBackdrop',
      description: 'An overlay displayed beneath the popover.\nRenders a `<div>` element.',
      attributes: {
        'data-open': 'Present when the popup is open.',
        'data-closed': 'Present when the popup is closed.',
        'data-starting-style': 'Present when the popup begins animating in.',
        'data-ending-style': 'Present when the popup is animating out.',
      },
    },
    Close: {
      slot: 'close',
      export: 'PopoverClose',
      description: 'A button that closes the popover.\nRenders a `<button>` element.',
      attributes: {},
      accepted: ['disabled'],
      props: {
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
        },
      },
      omit: ['disabled'],
    },
    Description: {
      slot: 'description',
      export: 'PopoverDescription',
      description:
        'A paragraph with additional information about the popover.\nRenders a `<p>` element.',
      attributes: {},
      accepted: ['id'],
    },
    Popup: {
      slot: 'popup',
      export: 'PopoverPopup',
      description: 'A container for the popover contents.\nRenders a `<div>` element.',
      attributes: {
        'data-open': 'Present when the popup is open.',
        'data-closed': 'Present when the popup is closed.',
        'data-starting-style': 'Present when the popup begins animating in.',
        'data-ending-style': 'Present when the popup is animating out.',
        'data-side': 'Indicates which side the popup is positioned relative to the trigger.',
        'data-align': 'Indicates how the popup is aligned relative to specified side.',
        'data-instant': 'Present if animations should be instant.',
      },
      cssVariables: {
        '--popup-width': {
          description: 'The width of the popup.',
          type: 'string',
        },
        '--popup-height': {
          description: 'The height of the popup.',
          type: 'string',
        },
      },
      internal: ['data-base-ui-focusable'],
      props: {
        initialFocus: {
          type: 'boolean | React.RefObject<HTMLElement | null> | ((openType: InteractionType) => boolean | void | HTMLElement | null)',
          description:
            'Determines the element to focus when the popover is opened.\nBy default, focus moves to the first tabbable element inside the popup, except when the popover\nis opened by touch — then the popup itself is focused to avoid opening the virtual keyboard.\n\n- `false`: Do not move focus.\n- `true`: Move focus based on the default behavior (first tabbable element or popup).\n- `RefObject`: Move focus to the ref element.\n- `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).\n  Return an element to focus, `true` to use the default behavior, `null` to fall back to the default behavior, or `false`/`undefined` to do nothing.',
        },
        finalFocus: {
          type: 'boolean | React.RefObject<HTMLElement | null> | ((closeType: InteractionType) => boolean | void | HTMLElement | null)',
          description:
            'Determines the element to focus when the popover is closed.\n\n- `false`: Do not move focus.\n- `true`: Move focus based on the default behavior (trigger or previously focused element).\n- `RefObject`: Move focus to the ref element.\n- `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).\n  Return an element to focus, `true` to use the default behavior, `null` to fall back to the default behavior, or `false`/`undefined` to do nothing.',
        },
      },
    },
    Portal: {
      slot: 'portal',
      export: 'PopoverPortal',
      description:
        'A portal element that moves the popup to a different part of the DOM.\nBy default, the portal element is appended to `<body>`.\nRenders a `<div>` element.',
      attributes: {},
      internal: ['data-base-ui-portal'],
      props: {
        container: {
          type: 'HTMLElement | ShadowRoot | React.RefObject<HTMLElement | ShadowRoot | null> | null',
          description: 'A parent element to render the portal element into.',
        },
        keepMounted: {
          description: 'Whether to keep the portal mounted in the DOM while the popup is hidden.',
        },
      },
    },
    Positioner: {
      slot: 'positioner',
      export: 'PopoverPositioner',
      description: 'Positions the popover against the trigger.\nRenders a `<div>` element.',
      attributes: {
        'data-open': 'Present when the popup is open.',
        'data-closed': 'Present when the popup is closed.',
        'data-anchor-hidden': 'Present when the anchor is hidden.',
        'data-side': 'Indicates which side the popup is positioned relative to the trigger.',
        'data-align': 'Indicates how the popup is aligned relative to specified side.',
      },
      cssVariables: {
        '--available-width': {
          description: 'The available width between the trigger and the edge of the viewport.',
          type: 'number',
        },
        '--available-height': {
          description: 'The available height between the trigger and the edge of the viewport.',
          type: 'number',
        },
        '--anchor-width': {
          description: "The anchor's width.",
          type: 'number',
        },
        '--anchor-height': {
          description: "The anchor's height.",
          type: 'number',
        },
        '--transform-origin': {
          description:
            'The coordinates that this element is anchored to. Used for animations and transitions.',
          type: 'string',
        },
        '--positioner-width': {
          description:
            "The width of the popover's positioner.\nIt is important to set `width` to this value when using CSS to animate size changes.",
          type: 'number',
        },
        '--positioner-height': {
          description:
            "The height of the popover's positioner.\nIt is important to set `height` to this value when using CSS to animate size changes.",
          type: 'number',
        },
      },
      internal: ['data-instant'],
      props: {
        disableAnchorTracking: {
          type: 'boolean',
          default: 'false',
          description:
            'Whether to disable the popup from tracking any layout shift of its positioning anchor.',
        },
        align: {
          type: 'Align',
          default: "'center'",
          description: 'How to align the popup relative to the specified side.',
        },
        alignOffset: {
          type: 'number | OffsetFunction',
          default: '0',
          description:
            'Additional offset along the alignment axis in pixels.\nAlso accepts a function that returns the offset to read the dimensions of the anchor\nand positioner elements, along with its side and alignment.\n\nThe function takes a `data` object parameter with the following properties:\n- `data.anchor`: the dimensions of the anchor element with properties `width` and `height`.\n- `data.positioner`: the dimensions of the positioner element with properties `width` and `height`.\n- `data.side`: which side of the anchor element the positioner is aligned against.\n- `data.align`: how the positioner is aligned relative to the specified side.',
        },
        side: {
          type: 'Side',
          default: "'bottom'",
          description:
            'Which side of the anchor element to align the popup against.\nMay automatically change to avoid collisions.',
        },
        sideOffset: {
          type: 'number | OffsetFunction',
          default: '0',
          description:
            'Distance between the anchor and the popup in pixels.\nAlso accepts a function that returns the distance to read the dimensions of the anchor\nand positioner elements, along with its side and alignment.\n\nThe function takes a `data` object parameter with the following properties:\n- `data.anchor`: the dimensions of the anchor element with properties `width` and `height`.\n- `data.positioner`: the dimensions of the positioner element with properties `width` and `height`.\n- `data.side`: which side of the anchor element the positioner is aligned against.\n- `data.align`: how the positioner is aligned relative to the specified side.',
        },
        arrowPadding: {
          type: 'number',
          default: '5',
          description:
            'Minimum distance to maintain between the arrow and the edges of the popup.\n\nUse it to prevent the arrow element from hanging out of the rounded corners of a popup.',
        },
        anchor: {
          type: 'Element | VirtualElement | React.RefObject<Element | null> | (() => Element | VirtualElement | null) | null',
          description:
            'An element to position the popup against.\nBy default, the popup will be positioned against the trigger.',
        },
        collisionAvoidance: {
          type: 'CollisionAvoidance',
          description:
            "Determines how to handle collisions when positioning the popup.\n\n`side` controls overflow on the preferred placement axis (`top`/`bottom` or `left`/`right`):\n- `'flip'`: keep the requested side when it fits; otherwise try the opposite side\n  (`top` and `bottom`, or `left` and `right`).\n- `'shift'`: never change side; keep the requested side and move the popup within\n  the clipping boundary so it stays visible.\n- `'none'`: do not correct side-axis overflow.\n\n`align` controls overflow on the alignment axis (`start`/`center`/`end`):\n- `'flip'`: keep side, but swap `start` and `end` when the requested alignment overflows.\n- `'shift'`: keep side and requested alignment, then nudge the popup along the\n  alignment axis to fit.\n- `'none'`: do not correct alignment-axis overflow.\n\n`fallbackAxisSide` controls fallback behavior on the perpendicular axis when the\npreferred axis cannot fit:\n- `'start'`: allow perpendicular fallback and try the logical start side first\n  (`top` before `bottom`, or `left` before `right` in LTR).\n- `'end'`: allow perpendicular fallback and try the logical end side first\n  (`bottom` before `top`, or `right` before `left` in LTR).\n- `'none'`: do not fallback to the perpendicular axis.\n\nWhen `side` is `'shift'`, explicitly setting `align` only supports `'shift'` or `'none'`.\nIf `align` is omitted, it defaults to `'flip'`.",
        },
        collisionBoundary: {
          type: 'Boundary',
          default: "'clipping-ancestors'",
          description:
            'An element or a rectangle that delimits the area that the popup is confined to.',
        },
        collisionPadding: {
          type: 'Padding',
          default: '5',
          description: 'Additional space to maintain from the edge of the collision boundary.',
        },
        sticky: {
          type: 'boolean',
          default: 'false',
          description:
            'Whether to maintain the popup in the viewport after\nthe anchor element was scrolled out of view.',
        },
        positionMethod: {
          type: '"absolute" | "fixed"',
          default: "'absolute'",
          description: 'Determines which CSS `position` property to use.',
        },
      },
    },
    Root: {
      export: 'PopoverRoot',
      description: "Groups all parts of the popover.\nDoesn't render its own HTML element.",
      options: true,
      bare: true,
      attributes: {},
      props: {
        defaultOpen: {
          description:
            'Whether the popover is initially open.\n\nTo render a controlled popover, use the `open` prop instead.',
        },
        open: {
          type: 'boolean',
          description: 'Whether the popover is currently open.',
        },
        onOpenChange: {
          type: '((open: boolean, eventDetails: PopoverRootChangeEventDetails) => void)',
          description: 'Event handler called when the popover is opened or closed.',
        },
        actionsRef: {
          type: 'React.RefObject<PopoverRootActions | null>',
          description:
            'A ref to imperative actions.\n- `unmount`: Ends the closing phase of the popover after an externally controlled closing animation finishes.\nCall `preventUnmountOnClose()` in `onOpenChange` first, otherwise the popover completes closing on its own.\nWhether it leaves the DOM is decided by `keepMounted` on the portal.\n- `close`: Closes the popover imperatively when called.',
        },
        defaultTriggerId: {
          type: 'string | null',
          description:
            'ID of the trigger that the popover is associated with.\nThis is useful in conjunction with the `defaultOpen` prop to create an initially open popover.',
        },
        handle: {
          type: 'PopoverHandle<Payload>',
          description:
            "A handle to associate the popover with a trigger.\nIf specified, allows external triggers to control the popover's open state.",
        },
        modal: {
          type: 'boolean | "trap-focus"',
          description:
            "Determines if the popover enters a modal state when open.\n- `true`: user interaction is limited to the popover: document page scroll is locked, and pointer interactions on outside elements are disabled.\n- `false`: user interaction with the rest of the document is allowed.\n- `'trap-focus'`: focus is trapped inside the popover, but document page scroll is not locked and pointer interactions outside of it remain enabled.\n\nOn touch devices, a `true` modal blocks outside taps but leaves the page scrollable unless the popup spans nearly the full viewport width, matching native iOS behavior.\n\nWhen `modal` is `true`, focus trapping is enabled only if `<Popover.Close>` is rendered\ninside `<Popover.Popup>`. It can be visually hidden with your own CSS if needed, such as\nTailwind's `sr-only` utility.\n\nWhen `modal` is `'trap-focus'`, render `<Popover.Close>` inside `<Popover.Popup>` so touch\nscreen readers can escape the popup.",
        },
        announce: {
          description:
            'Whether the popup is a short note that is read out when a press on the trigger opens it.\nFocus stays on the trigger, the popup has the `note` role instead of `dialog`, and its text is\nannounced to screen readers. Only for text: use a plain popover when the popup has links,\nbuttons or fields.',
        },
        onOpenChangeComplete: {
          type: '((open: boolean) => void)',
          description:
            'Event handler called after any animations complete when the popover is opened or closed.',
        },
        triggerId: {
          type: 'string | null',
          description:
            "ID of the trigger that the popover is associated with.\nThis is useful in conjunction with the `open` prop to create a controlled popover.\nThere's no need to specify this prop when the popover is uncontrolled (that is, when the `open` prop is not set).",
        },
        children: {
          type: 'React.ReactNode | PayloadChildRenderFunction<Payload>',
          default: null,
          required: false,
          description:
            'The content of the popover.\nThis can be a regular React node or a render function that receives the `payload` of the active trigger.',
        },
      },
    },
    Title: {
      slot: 'title',
      export: 'PopoverTitle',
      description: 'A heading that labels the popover.\nRenders an `<h2>` element.',
      attributes: {},
      accepted: ['id'],
    },
    Trigger: {
      slot: 'trigger',
      export: 'PopoverTrigger',
      description: 'A button that opens the popover.\nRenders a `<button>` element.',
      attributes: {
        'data-popup-open': 'Present when the corresponding popover is open.',
        'data-pressed': 'Present when the trigger is pressed.',
        'data-disabled': 'Present when the trigger is disabled.',
      },
      internal: ['data-base-ui-click-trigger'],
      accepted: ['disabled'],
      props: {
        handle: {
          type: 'PopoverHandle<Payload>',
          description: 'A handle to associate the trigger with a popover.',
        },
        nativeButton: {
          description:
            'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).\nWhether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (e.g. `<div>`).',
        },
        payload: {
          type: 'Payload',
          description: 'A payload to pass to the popover when it is opened.',
        },
        openOnHover: {
          description: 'Whether the popover should also open when the trigger is hovered.',
        },
        delay: {
          description:
            'How long to wait before the popover may be opened on hover. Specified in milliseconds.\n\nRequires the `openOnHover` prop.',
        },
        closeDelay: {
          description:
            'How long to wait before closing the popover that was opened on hover.\nSpecified in milliseconds.\n\nRequires the `openOnHover` prop.',
        },
        id: {
          type: 'string',
          default: null,
          required: false,
          description:
            'ID of the trigger. In addition to being forwarded to the rendered element,\nit is also used to specify the active trigger for the popover in controlled mode (with the PopoverRoot `triggerId` prop).',
        },
      },
      omit: ['key', 'disabled'],
    },
    Viewport: {
      slot: 'viewport',
      export: 'PopoverViewport',
      description:
        'A viewport for displaying content transitions.\nThis component is only required if one popup can be opened by multiple triggers, its content\nchanges based on the trigger, and switching between them is animated.\nRenders a `<div>` element.',
      attributes: {
        'data-current':
          "Applied to the direct child of the viewport when no transitions are present or the new content when it's entering.",
        'data-previous':
          'Applied to the direct child of the viewport that contains the exiting content when transitions are present.',
        'data-activation-direction':
          'Indicates the direction from which the popup was activated.\nThis can be used to create directional animations based on how the popup was triggered.\nContains space-separated values for both horizontal and vertical axes.',
        'data-transitioning':
          'Indicates that the viewport is currently transitioning between old and new content.',
        'data-instant': 'Present if animations should be instant.',
      },
      cssVariables: {
        '--popup-width': {
          description:
            "The width of the parent popup.\nThis variable is placed on the 'previous' container and stores the width of the popup when the previous content was rendered.\nIt can be used to freeze the dimensions of the popup when animating between different content.",
          type: 'string',
        },
        '--popup-height': {
          description:
            "The height of the parent popup.\nThis variable is placed on the 'previous' container and stores the height of the popup when the previous content was rendered.\nIt can be used to freeze the dimensions of the popup when animating between different content.",
          type: 'string',
        },
      },
      helper: ['data-current', 'data-previous'],
      props: {
        children: {
          type: 'React.ReactNode',
          default: null,
          required: false,
          description: 'The content to render inside the transition container.',
        },
      },
    },
  },
  others: [
    {
      name: 'createHandle',
      description:
        'Creates a new handle to connect a Popover.Root with detached Popover.Trigger components.',
    },
    {
      name: 'Handle',
      description:
        'Controls a Popover imperatively and associates detached `Popover.Trigger` components with a\n`Popover.Root`. Create one with `Popover.createHandle()` and pass it to the `handle` prop of the\nroot and of any triggers rendered outside of it.\n\nThe imperative methods take effect only while a root using this handle is mounted; calls made\nbefore a root attaches (or after it unmounts) are ignored.',
    },
  ],
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const popoverSamples = {
  modal: [false, true, 'trap-focus'],
}

export const popoverTree: PartTree = {
  component: 'Popover',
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
          { part: 'Backdrop' },
          {
            part: 'Positioner',
            keep: true,
            children: [
              {
                part: 'Popup',
                children: [
                  { part: 'Arrow' },
                  { part: 'Title', children: ['Title'] },
                  { part: 'Description', children: ['Description'] },
                  { part: 'Close', children: ['Close'] },
                ],
              },
            ],
          },
        ],
      },
    ],
  },
}
