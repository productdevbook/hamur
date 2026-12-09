import type { Snippet } from 'svelte'
import type {
  TourLabels,
  TourMissingTarget,
  TourOpenChangeReason,
  TourSpotlightRadius,
  TourStep as CoreTourStep,
  TourStepChangeReason,
} from '@hamur/ui-core'
import type { TourHandle } from '@hamur/ui-dom/tour-primitive'
import type { AnchorPositioningProps } from '../internals/positionerProps'
import type { PartProps } from '../internals/primitive.svelte'

/** A virtual target: anything with a bounding rectangle. */
export interface TourVirtualElement {
  getBoundingClientRect(): DOMRect
  contextElement?: Element | undefined
}

/** A target: a CSS selector, an element, a virtual element, a `{ current }` ref or a getter. */
export type TourTarget =
  | string
  | Element
  | TourVirtualElement
  | { readonly current: Element | null }
  | (() => Element | TourVirtualElement | null)

/** Popover's `initialFocus` type. */
export type TourStepInitialFocus =
  | boolean
  | { readonly current: HTMLElement | null }
  | ((openType: string) => void | boolean | HTMLElement | null)

export type TourStep<Data = unknown> = CoreTourStep<Data, TourTarget, TourStepInitialFocus>

export interface TourChangeEventDetails {
  reason: TourOpenChangeReason
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface TourStepChangeEventDetails {
  reason: TourStepChangeReason
  event: Event
  trigger: Element | undefined
  /** The index of the requested step. */
  index: number
  /** The number of steps. */
  count: number
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export type { TourLabels, TourMissingTarget, TourSpotlightRadius }

export interface TourRootActions {
  start: (stepId?: string) => void
  next: () => void
  previous: () => void
  goTo: (stepId: string) => void
  close: () => void
  unmount: () => void
}

export interface TourChildRenderArgs<Data = unknown> {
  /** The shown step, kept through the exit transition, then `null`. */
  step: TourStep<Data> | null
  /** The shown step's index, `-1` with no step. */
  index: number
  /** The number of steps. */
  count: number
  first: boolean
  last: boolean
  /** Whether the tour is open; `false` as soon as closing starts. */
  open: boolean
}

export interface TourRootProps<Data = unknown> {
  /** The steps of the tour, in order. Each step has a unique `id`. */
  steps: readonly TourStep<Data>[]
  /**
   * Whether the tour is initially open. To render a controlled tour, use `open`.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /** Whether the tour is currently open. */
  open?: boolean | undefined
  /** Event handler called when the tour is opened or closed. */
  onOpenChange?: ((open: boolean, details: TourChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the tour is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** The id of the shown step. To render an uncontrolled tour, use `defaultStep` instead. */
  step?: string | undefined
  /** The id of the step an uncontrolled tour starts at. Defaults to the first step. */
  defaultStep?: string | undefined
  /** Event handler called when a step is requested, before its target is looked up. */
  onStepChange?: ((stepId: string, details: TourStepChangeEventDetails) => void) | undefined
  /**
   * Determines if the tour enters a modal state when open.
   * - `true`: focus is trapped in the popup and the target, the rest of the page is hidden from
   *   assistive technology, and pointer interactions outside the hole are blocked.
   * - `'trap-focus'`: focus is trapped and the rest of the page hidden, but pointer interactions
   *   stay enabled.
   * - `false`: user interaction with the rest of the document is allowed.
   *
   * The page never scrolls locked.
   * @default true
   */
  modal?: boolean | 'trap-focus' | undefined
  /**
   * Whether a press outside the popup, the target and the spotlight element is ignored.
   * @default true
   */
  disablePointerDismissal?: boolean | undefined
  /**
   * Whether pointer interactions with the target through the hole are blocked.
   * @default false
   */
  disableTargetInteraction?: boolean | undefined
  /**
   * Whether `ArrowRight` and `ArrowLeft` move to the next and previous steps.
   * @default true
   */
  keyboardNavigation?: boolean | undefined
  /**
   * Whether the shown target's `aria-describedby` gets the Description's id.
   * @default true
   */
  describeTarget?: boolean | undefined
  /**
   * The space around the spotlight element in the hole, in px. A step's value wins.
   * @default 8
   */
  spotlightPadding?: number | undefined
  /**
   * The corner radius of the hole: a number, the corners of an object, or `'auto'` to follow
   * the spotlight element's own corners. A step's value wins.
   * @default 'auto'
   */
  spotlightRadius?: TourSpotlightRadius | undefined
  /**
   * How long to wait for a step's target to appear, in ms. `0` does not wait. A step's value
   * wins.
   * @default 3000
   */
  targetTimeout?: number | undefined
  /**
   * What a step whose target is still missing at the timeout does: `'skip'` shows the next step
   * in the direction of travel, `'center'` shows the step centered, `'close'` closes the tour. A
   * step's value wins.
   * @default 'skip'
   */
  missingTarget?: TourMissingTarget | undefined
  /** The texts of the parts. An `undefined` value keeps the default. */
  labels?: Partial<TourLabels> | undefined
  /**
   * A ref to imperative actions.
   * - `start`: Opens the tour, at the given step id.
   * - `next`, `previous`, `goTo`: Move between steps.
   * - `close`: Closes the tour.
   * - `unmount`: Ends the closing phase after an externally controlled closing animation
   *   finishes.
   */
  actionsRef?: { current: TourRootActions | null } | undefined
  /** A handle to associate the tour with detached triggers. */
  handle?: TourHandle | undefined
  /** The content of the tour. Receives the shown step. */
  children?: Snippet<[TourChildRenderArgs<Data>]> | undefined
}

export interface TourTriggerState {
  /** Whether the tour is running. */
  open: boolean
  /** Whether the trigger is disabled. */
  disabled: boolean
}

export interface TourTriggerProps extends PartProps<TourTriggerState> {
  ref?: HTMLButtonElement | null | undefined
  /** The id of the step the tour starts at when this trigger opens it. */
  step?: string | undefined
  /** A handle to associate the trigger with a tour rendered elsewhere. */
  handle?: TourHandle | undefined
  /**
   * Whether the trigger ignores user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
  /** ID of the trigger. */
  id?: string | undefined
}

export interface TourPortalProps extends PartProps<Record<string, never>> {
  /**
   * Whether to keep the portal mounted in the DOM while the tour is closed.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * A parent element to render the portal element into. Step selectors are resolved in its root
   * node, a document or a shadow root.
   */
  container?:
    | HTMLElement
    | ShadowRoot
    | { current: HTMLElement | ShadowRoot | null }
    | null
    | undefined
}

export interface TourBackdropState {
  /** Whether the tour is open. */
  open: boolean
  /** Whether the shown step is centered. */
  centered: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface TourBackdropProps extends PartProps<TourBackdropState> {
  ref?: HTMLDivElement | null | undefined
}

export interface TourSpotlightState {
  /** Whether the tour is open. */
  open: boolean
  /** Whether the last move came from scroll, resize or layout rather than a step change. */
  instant: boolean
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
}

export interface TourSpotlightProps extends PartProps<TourSpotlightState> {
  ref?: HTMLDivElement | null | undefined
}

export interface TourPositionerState {
  /** Whether the tour is open. */
  open: boolean
  /** The side of the target the popup is placed on. */
  side: string
  /** The alignment of the popup relative to the target. */
  align: string
  /** Whether the target is hidden. */
  anchorHidden: boolean
  /** Whether the shown step is centered. */
  centered: boolean
  /** Whether the last move came from scroll, resize or layout rather than a step change. */
  instant: boolean
}

export interface TourPositionerProps
  extends
    PartProps<TourPositionerState>,
    Omit<AnchorPositioningProps, 'anchor' | 'disableAnchorTracking'> {
  ref?: HTMLDivElement | null | undefined
  /**
   * Distance between the target and the popup in pixels. A step's `sideOffset` wins.
   * @default 12
   */
  sideOffset?: AnchorPositioningProps['sideOffset']
}

export interface TourPopupState {
  /** Whether the tour is open. */
  open: boolean
  /** The side of the target the popup is placed on. */
  side: string
  /** The alignment of the popup relative to the target. */
  align: string
  /** Whether transitions should be skipped. */
  instant: 'dismiss' | 'click' | 'focus' | 'trigger-change' | undefined
  /** The transition status of the component. */
  transitionStatus: 'starting' | 'ending' | undefined
  /** Whether the shown step is the first. */
  first: boolean
  /** Whether the shown step is the last. */
  last: boolean
  /** Whether the shown step is centered. */
  centered: boolean
  /** The direction of the last step change, `undefined` on open. */
  direction: 'next' | 'previous' | undefined
  /** Whether the next step's target is being waited for. */
  resolving: boolean
}

export interface TourPopupProps extends PartProps<TourPopupState> {
  ref?: HTMLDivElement | null | undefined
  /**
   * Determines the element to focus on open and on every step change. A step's `initialFocus`
   * wins. By default, the popup itself is focused.
   *
   * - `false`: Do not move focus.
   * - `true`: Focus the popup.
   * - `{ current }`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`) and
   *   `{ step, index }`. Return an element to focus, `true` or `null` to focus the popup, or
   *   `false`/`undefined` to do nothing.
   */
  initialFocus?:
    | boolean
    | { current: HTMLElement | null }
    | ((
        openType: string,
        info: { step: TourStep<any> | null; index: number },
      ) => void | boolean | HTMLElement | null)
    | undefined
  /**
   * Determines the element to focus when the tour closes.
   *
   * - `false`: Do not move focus.
   * - `true`: Move focus based on the default behavior (trigger or previously focused element).
   * - `{ current }`: Move focus to the ref element.
   * - `function`: Called with the interaction type (`mouse`, `touch`, `pen`, or `keyboard`).
   *   Return an element to focus, `true` to use the default behavior, `null` to fall back to the
   *   default behavior, or `false`/`undefined` to do nothing.
   */
  finalFocus?:
    | boolean
    | { current: HTMLElement | null }
    | ((closeType: string) => void | boolean | HTMLElement | null)
    | undefined
}

export interface TourArrowState {
  /** Whether the tour is open. */
  open: boolean
  /** The side of the target the popup is placed on. */
  side: string
  /** The alignment of the popup relative to the target. */
  align: string
  /** Whether the arrow cannot be centered on the target. */
  uncentered: boolean
}

export interface TourArrowProps extends PartProps<TourArrowState> {
  ref?: HTMLDivElement | null | undefined
}

export interface TourTitleProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export interface TourDescriptionProps extends PartProps<Record<string, never>> {
  id?: string | undefined
}

export interface TourProgressState {
  /** The shown step's index. */
  index: number
  /** The number of steps. */
  count: number
  /** Whether the shown step is the first. */
  first: boolean
  /** Whether the shown step is the last. */
  last: boolean
}

export interface TourProgressProps extends PartProps<TourProgressState> {
  ref?: HTMLSpanElement | null | undefined
}

export interface TourPreviousState {
  /** Whether the shown step is the first, where the button does nothing. */
  disabled: boolean
}

export interface TourPreviousProps extends PartProps<TourPreviousState> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the button stays focusable on the first step, where it is disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export interface TourNextState {
  /** Whether the shown step is the last, where the button finishes the tour. */
  last: boolean
}

export interface TourNextProps extends PartProps<TourNextState> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface TourSkipProps extends PartProps<Record<string, never>> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export interface TourCloseProps extends PartProps<Record<string, never>> {
  ref?: HTMLButtonElement | null | undefined
  /**
   * Whether the rendered element is a native `<button>`.
   * @default true
   */
  nativeButton?: boolean | undefined
}
