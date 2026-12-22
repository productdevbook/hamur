import { keyed, opt } from '@hamur/ui-core/primitive/index'
import type { Align, Side } from './anchorPositioning'
import type { TransitionStatus } from './types'

/**
 * What the popup primitives' slots share (01 · Popup layer): the kernel state a popup runtime
 * mirrors (`createPopupRuntime`) and the attributes every popup part renders from it.
 */

type View = {
  readonly open: boolean
  readonly transitionStatus: TransitionStatus
  readonly side: Side
  readonly align: Align
}

/**
 * `getPositionerStyles` of a positioner not placed yet, as `toStyleText` writes it; a literal, so an
 * unanchored popup does not bundle the positioning code (a test checks the two agree).
 */
export const INITIAL_POSITIONER_STYLE =
  'position: fixed;top: 0px;left: 0px;--available-width: 100vw;--available-height: 100vh;opacity: 0;'

/** Closed, never opened, and with no handle or `actionsRef` to reach it (rule 12). */
export const popupPrimitiveAsleep = (options: {
  open?: boolean
  defaultOpen?: boolean
  handle?: unknown
  actionsRef?: unknown
}) => !(options.open ?? options.defaultOpen) && options.handle == null && options.actionsRef == null

/** The kernel keys `createPopupRuntime` writes; `open` is the initial open state. */
export const popupOpenState = (
  open: boolean,
  options: { triggerId?: string | null | undefined; defaultTriggerId?: string | null | undefined },
) => ({
  open,
  mounted: open,
  transitionStatus: undefined as TransitionStatus,
  instant: undefined as string | undefined,
  reason: null as string | null,
  activeTrigger: keyed<string | null>(options.triggerId ?? options.defaultTriggerId ?? null),
  soleTrigger: false,
  payload: undefined as unknown,
  guards: false,
  transitioning: false,
})

/** `popupOpenState` and the keys an anchored popup's Positioner, Arrow and Viewport read. */
export const popupRuntimeState = (
  open: boolean,
  options: { triggerId?: string | null | undefined; defaultTriggerId?: string | null | undefined },
  side: Side = 'bottom',
) => ({
  ...popupOpenState(open, options),
  side,
  align: 'center' as Align,
  anchorHidden: false,
  positionerStyle: INITIAL_POSITIONER_STYLE,
  /** The popover box reset of an in-place Positioner, for a style that replaces the placement. */
  topLayerBox: '',
  arrowStyle: 'position: absolute;',
  arrowUncentered: true,
  activationDirection: undefined as string | undefined,
  viewportKey: 'current-0',
  viewportStarting: false,
})

export const on = (flag: boolean) => (flag ? '' : undefined)
export const starting = (state: { transitionStatus: TransitionStatus }) =>
  state.transitionStatus === 'starting' ? 'transition: none;' : ''
export const openAttrs = {
  'data-open': (state: View) => on(state.open),
  'data-closed': (state: View) => on(!state.open),
}
export const transitionAttrs = {
  'data-starting-style': (state: View) => on(state.transitionStatus === 'starting'),
  'data-ending-style': (state: View) => on(state.transitionStatus === 'ending'),
}
/** The roles `aria-haspopup` can name. */
const HASPOPUP = /* @__PURE__ */ new Set<string | undefined>([
  'dialog',
  'grid',
  'listbox',
  'menu',
  'tree',
])

/** A popup's `role`, by its options, and the `aria-haspopup` of its trigger, which has to match it. */
export const popupRoleAttrs = <Options>(roleOf: (options: Options) => string | undefined) => ({
  popup: { role: (_: unknown, options: Options) => roleOf(options) },
  trigger: {
    'aria-haspopup': (_: unknown, options: Options) => {
      const role = roleOf(options)
      return HASPOPUP.has(role) ? role : undefined
    },
  },
})
export const placedAttrs = {
  'data-side': (state: View) => state.side,
  'data-align': (state: View) => state.align,
}

/** The placement props of an anchored positioner (`useAnchorPositioning`'s shared parameters). */
export const positionerProps = () => ({
  anchor: /* @__PURE__ */ opt.value(),
  positionMethod: /* @__PURE__ */ opt.value<'absolute' | 'fixed'>(),
  side: /* @__PURE__ */ opt.value<Side>(),
  sideOffset: /* @__PURE__ */ opt.value(),
  align: /* @__PURE__ */ opt.value<Align>(),
  alignOffset: /* @__PURE__ */ opt.value(),
  collisionBoundary: /* @__PURE__ */ opt.value(),
  collisionPadding: /* @__PURE__ */ opt.value(),
  sticky: /* @__PURE__ */ opt.boolean({ default: false }),
  arrowPadding: /* @__PURE__ */ opt.value<number>(),
  disableAnchorTracking: /* @__PURE__ */ opt.boolean({ default: false }),
  collisionAvoidance: /* @__PURE__ */ opt.value(),
  nodeId: /* @__PURE__ */ opt.value<string>(),
  parentId: /* @__PURE__ */ opt.value<string | null>(),
})

/** A button part's props and attributes (`useButton`): native, or a `role="button"` element. */
export const buttonProps = {
  disabled: /* @__PURE__ */ opt.boolean({ default: false }),
  nativeButton: /* @__PURE__ */ opt.boolean({ default: true }),
}
export type ButtonProps = { disabled: boolean; nativeButton: boolean }
export const buttonAttrs = {
  type: (_: unknown, __: unknown, props: ButtonProps) =>
    props.nativeButton ? 'button' : undefined,
  role: (_: unknown, __: unknown, props: ButtonProps) =>
    props.nativeButton ? undefined : 'button',
  tabindex: (_: unknown, __: unknown, props: ButtonProps) =>
    !props.nativeButton && props.disabled ? '-1' : '0',
  disabled: (_: unknown, __: unknown, props: ButtonProps) =>
    on(props.nativeButton && props.disabled),
  'aria-disabled': (_: unknown, __: unknown, props: ButtonProps) =>
    !props.nativeButton && props.disabled ? 'true' : undefined,
}
