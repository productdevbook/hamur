'use client'
import * as React from 'react'
import type { VirtualElement } from '@floating-ui/react-dom'
import type { InteractionType } from '@hamur/ui-utils/useEnhancedClickHandler'
import type {
  TourLabels,
  TourMissingTarget,
  TourOpenChangeReason,
  TourSpotlightRadius,
  TourStep as CoreTourStep,
  TourStepChangeReason,
} from '@hamur/ui-core'
import { tourChildArgs, tourPrimitive, tourTags, tourText } from '@hamur/ui-dom/tour-primitive'
import type { TourHandle, TourOptions, TourTextSlot } from '@hamur/ui-dom/tour-primitive'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import { instanceContext, useRootInstance, useSelect } from '../../internals/primitive'
import type { RootCapability } from '../../internals/primitive'
import { anchoredPopupParts } from '../../internals/primitive-popup-anchored'

const selectShown = (state: { shownStepId: string | null }) => state.shownStepId
const selectOpen = (state: { open: boolean }) => state.open
const selectMounted = (state: { mounted: boolean }) => state.mounted
const selectSteps = (_: unknown, options: TourOptions) => options.steps

/** The Root renders again on a step change and an open change, then the runtime's `commit` runs. */
const tourRoot: RootCapability = (instance, _options, props) => ({
  props,
  deps: [
    useSelect(instance, selectShown),
    useSelect(instance, selectOpen),
    useSelect(instance, selectMounted),
  ],
})

export const tourParts = anchoredPopupParts(tourPrimitive, tourTags, 'Tour', tourRoot)

const RootContext = instanceContext(tourPrimitive)
const useTourInstance = () => useRootInstance(RootContext, 'Tour')

const textSelectors = {} as Record<TourTextSlot, (state: any, options: TourOptions) => string>
for (const slot of ['progress', 'previous', 'next', 'skip', 'close'] as const) {
  textSelectors[slot] = (state, options) => tourText(slot, state, options)
}

/** A part's children, its default text when it has none. */
export function useTourText(slot: TourTextSlot, children: React.ReactNode) {
  const text = useSelect(useTourInstance(), textSelectors[slot])
  return children === undefined ? text : children
}

function StepChildren({ render }: { render: (args: TourChildRenderArgs<any>) => React.ReactNode }) {
  const instance = useTourInstance()
  const shownStepId = useSelect(instance, selectShown)
  const open = useSelect(instance, selectOpen)
  const steps = useSelect(instance, selectSteps)
  return render(
    tourChildArgs({ shownStepId, open }, { steps } as TourOptions) as TourChildRenderArgs<any>,
  )
}

/**
 * Groups all parts of the tour.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourRoot<Data = unknown>(props: TourRoot.Props<Data>) {
  const { children } = props
  const Root = tourParts.Root as React.FC<Record<string, unknown>>
  return (
    <Root {...props}>
      {typeof children === 'function' ? <StepChildren render={children} /> : children}
    </Root>
  )
}

/** A target: a CSS selector, an element, a virtual element, a ref or a getter. */
export type TourTarget =
  | string
  | Element
  | VirtualElement
  | React.RefObject<Element | null>
  | (() => Element | VirtualElement | null)

/** Popover's `initialFocus` type. */
export type TourStepInitialFocus =
  | boolean
  | React.RefObject<HTMLElement | null>
  | ((openType: InteractionType) => void | boolean | HTMLElement | null)

export type TourStep<Data = unknown> = CoreTourStep<Data, TourTarget, TourStepInitialFocus>

export interface TourRootState {}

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
  /**
   * The steps of the tour, in order. Each step has a unique `id`.
   */
  steps: readonly TourStep<Data>[]
  /**
   * Whether the tour is initially open.
   *
   * To render a controlled tour, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Whether the tour is currently open.
   */
  open?: boolean | undefined
  /**
   * Event handler called when the tour is opened or closed.
   */
  onOpenChange?: ((open: boolean, eventDetails: TourRoot.ChangeEventDetails) => void) | undefined
  /**
   * Event handler called after any animations complete when the tour is opened or closed.
   */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /**
   * The id of the shown step. To render an uncontrolled tour, use `defaultStep` instead.
   */
  step?: string | undefined
  /**
   * The id of the step an uncontrolled tour starts at. Defaults to the first step.
   */
  defaultStep?: string | undefined
  /**
   * Event handler called when a step is requested, before its target is looked up.
   */
  onStepChange?:
    | ((stepId: string, eventDetails: TourRoot.StepChangeEventDetails) => void)
    | undefined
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
   * The corner radius of the hole: a number, the corners of an object, or `'auto'` to follow the
   * spotlight element's own corners. A step's value wins.
   * @default 'auto'
   */
  spotlightRadius?: TourSpotlightRadius | undefined
  /**
   * How long to wait for a step's target to appear, in ms. `0` does not wait. A step's value wins.
   * @default 3000
   */
  targetTimeout?: number | undefined
  /**
   * What a step whose target is still missing at the timeout does: `'skip'` shows the next step in
   * the direction of travel, `'center'` shows the step centered, `'close'` closes the tour. A
   * step's value wins.
   * @default 'skip'
   */
  missingTarget?: TourMissingTarget | undefined
  /**
   * The texts of the parts. An `undefined` value keeps the default.
   */
  labels?: Partial<TourLabels> | undefined
  /**
   * A ref to imperative actions.
   * - `start`: Opens the tour, at the given step id.
   * - `next`, `previous`, `goTo`: Move between steps.
   * - `close`: Closes the tour.
   * - `unmount`: Ends the closing phase after an externally controlled closing animation finishes.
   */
  actionsRef?: React.RefObject<TourRoot.Actions | null> | undefined
  /**
   * A handle to associate the tour with detached triggers.
   */
  handle?: TourHandle | undefined
  /**
   * The content of the tour.
   * This can be a regular React node or a function that receives the shown step.
   */
  children?: React.ReactNode | ((args: TourChildRenderArgs<Data>) => React.ReactNode)
}

export interface TourRootActions {
  start: (stepId?: string) => void
  next: () => void
  previous: () => void
  goTo: (stepId: string) => void
  close: () => void
  unmount: () => void
}

export type TourRootChangeEventReason = TourOpenChangeReason
export type TourRootChangeEventDetails = BaseUIChangeEventDetails<TourRoot.ChangeEventReason> & {
  /** Prevents the popup from unmounting until the `unmount` action is called. */
  preventUnmountOnClose: () => void
}
export type TourRootStepChangeEventReason = TourStepChangeReason
export type TourRootStepChangeEventDetails = BaseUIChangeEventDetails<
  TourRoot.StepChangeEventReason,
  { index: number; count: number }
>

export namespace TourRoot {
  export type State = TourRootState
  export type Props<Data = unknown> = TourRootProps<Data>
  export type Actions = TourRootActions
  export type ChangeEventReason = TourRootChangeEventReason
  export type ChangeEventDetails = TourRootChangeEventDetails
  export type StepChangeEventReason = TourRootStepChangeEventReason
  export type StepChangeEventDetails = TourRootStepChangeEventDetails
  export type ChildRenderArgs<Data = unknown> = TourChildRenderArgs<Data>
}
