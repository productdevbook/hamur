import { createComponent, createEffect, createMemo, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { awakeApi as runtime } from '@hamur/ui-core/primitive/index'
import type {
  TourLabels,
  TourMissingTarget,
  TourSpotlightRadius,
  TourStep as CoreTourStep,
} from '@hamur/ui-core'
import {
  tourPrimitive,
  tourShownStep,
  tourStepInfo,
  tourTags,
  tourText,
} from '@hamur/ui-dom/tour-primitive'
import type { TourHandle, TourOptions, TourTextSlot } from '@hamur/ui-dom/tour-primitive'
import { anchoredPopupParts } from '../internals/primitive-popup-anchored'
import { useRootInstance, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { TourChangeEventDetails, TourStepChangeEventDetails } from './context'

/** A target: a CSS selector, an element, a virtual element, a ref (`{ current }`) or a getter. */
export type TourTarget =
  | string
  | Element
  | { getBoundingClientRect(): DOMRect; contextElement?: Element | undefined }
  | { readonly current: Element | null }
  | (() => Element | { getBoundingClientRect(): DOMRect } | null | undefined)

/** Popover's `initialFocus` type. */
export type TourStepInitialFocus =
  | boolean
  | { readonly current: HTMLElement | null }
  | ((openType: string) => void | boolean | HTMLElement | null)

export type TourStep<Data = unknown> = CoreTourStep<Data, TourTarget, TourStepInitialFocus>

export interface TourChildRenderArgs<Data = unknown> {
  /** The shown step, kept through the exit transition, then `null`. */
  readonly step: TourStep<Data> | null
  /** The shown step's index, `-1` with no step. */
  readonly index: number
  /** The number of steps. */
  readonly count: number
  readonly first: boolean
  readonly last: boolean
  /** Whether the tour is open; `false` as soon as closing starts. */
  readonly open: boolean
}

export interface TourRootActions {
  start: (stepId?: string) => void
  next: () => void
  previous: () => void
  goTo: (stepId: string) => void
  close: () => void
  unmount: () => void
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
  onOpenChange?: ((open: boolean, eventDetails: TourChangeEventDetails) => void) | undefined
  /** Event handler called after any animations complete when the tour is opened or closed. */
  onOpenChangeComplete?: ((open: boolean) => void) | undefined
  /** The id of the shown step. To render an uncontrolled tour, use `defaultStep` instead. */
  step?: string | undefined
  /** The id of the step an uncontrolled tour starts at. Defaults to the first step. */
  defaultStep?: string | undefined
  /** Event handler called when a step is requested, before its target is looked up. */
  onStepChange?: ((stepId: string, eventDetails: TourStepChangeEventDetails) => void) | undefined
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
  /** The texts of the parts. An `undefined` value keeps the default. */
  labels?: Partial<TourLabels> | undefined
  /**
   * A ref to imperative actions.
   * - `start`: Opens the tour, at the given step id.
   * - `next`, `previous`, `goTo`: Move between steps.
   * - `close`: Closes the tour.
   * - `unmount`: Ends the closing phase after an externally controlled closing animation finishes.
   */
  actionsRef?: { current: TourRootActions | null } | undefined
  /** A handle to associate the tour with detached triggers. */
  handle?: TourHandle | undefined
  /**
   * The content of the tour: nodes, or a function that receives the shown step. The function
   * receives a live object: read its fields in the JSX it returns.
   */
  children?: JSX.Element | ((args: TourChildRenderArgs<Data>) => JSX.Element)
}

const selectShown = (state: { shownStepId: string | null }) => state.shownStepId
const selectOpen = (state: { open: boolean }) => state.open
const selectMounted = (state: { mounted: boolean }) => state.mounted

/**
 * The function child's live object, and `commit` after each render of the Root that changed the
 * shown step, `open` or `mounted`.
 */
const tourRoot: RootCapability = (instance, options, props) => {
  const shown = useSelect(instance, selectShown)
  const open = useSelect(instance, selectOpen)
  const mounted = useSelect(instance, selectMounted)
  const steps = () => (options.steps ?? []) as TourOptions['steps']
  const step = createMemo(
    () => tourShownStep({ shownStepId: shown() }, { steps: steps() } as TourOptions) ?? null,
  )
  const info = createMemo(() =>
    tourStepInfo({ shownStepId: step() ? shown() : null }, { steps: steps() } as TourOptions),
  )
  const args: TourChildRenderArgs<any> = {
    get step() {
      return step() as TourStep<any> | null
    },
    get index() {
      return info().index
    },
    get count() {
      return info().count
    },
    get first() {
      return info().first
    },
    get last() {
      return info().last
    },
    get open() {
      return open()
    },
  }
  return {
    props: merge(props, {
      get children() {
        const children = props.children
        return typeof children === 'function' ? children(args) : children
      },
    }),
    after: () => {
      createEffect(
        () => [shown(), open(), mounted()],
        () => runtime(instance)?.commit(),
        { defer: true },
      )
    },
  }
}

export const parts = anchoredPopupParts(tourPrimitive, tourTags, 'Tour', undefined, tourRoot)

const textSelectors = {} as Record<TourTextSlot, (state: any, options: TourOptions) => string>
for (const slot of ['progress', 'previous', 'next', 'skip', 'close'] as const) {
  textSelectors[slot] = (state, options) => tourText(slot, state, options)
}

/** A part's props with its default text as the children it has none of. */
export function withTourText<P extends { children?: unknown }>(slot: TourTextSlot, props: P) {
  const text = useSelect(useRootInstance(tourPrimitive, 'Tour'), textSelectors[slot])
  return merge(props, {
    get children() {
      return props.children === undefined ? text() : props.children
    },
  })
}

/**
 * Groups all parts of the tour.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Tour](https://base-ui.com/react/components/tour)
 */
export function TourRoot<Data = unknown>(props: TourRootProps<Data>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export type TourRootChangeEventDetails = TourChangeEventDetails
export type TourRootStepChangeEventDetails = TourStepChangeEventDetails

export namespace TourRoot {
  export type Props<Data = unknown> = TourRootProps<Data>
  export type Actions = TourRootActions
  export type ChangeEventDetails = TourChangeEventDetails
  export type StepChangeEventDetails = TourStepChangeEventDetails
  export type ChildRenderArgs<Data = unknown> = TourChildRenderArgs<Data>
}
