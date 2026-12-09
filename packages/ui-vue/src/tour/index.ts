import { computed, createTextVNode, onUpdated } from 'vue'
import type { VNode } from 'vue'
import type { VirtualElement } from '@floating-ui/dom'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type {
  TourOpenChangeReason,
  TourStep as CoreTourStep,
  TourStepChangeReason,
} from '@hamur/ui-core'
import {
  createTourHandle,
  TourHandle,
  tourChildArgs,
  tourPrimitive,
  tourTags,
  tourText,
} from '@hamur/ui-dom/tour-primitive'
import type { TourOptions, TourRuntime, TourTextSlot, TourView } from '@hamur/ui-dom/tour-primitive'
import { withState } from '../listbox/lives'
import { modelChange, useOption, useSelect } from '../primitive'
import type { PartLife, RootCapability } from '../primitive'
import { focusTarget } from '../primitive-popup'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import type { PopupParts } from '../primitive-popup'

/** A target: a CSS selector, an element, a virtual element, a `{ current }` ref or a getter. */
export type TourTarget =
  | string
  | Element
  | VirtualElement
  | { readonly current: Element | null }
  | (() => Element | VirtualElement | null)

/** Popover's `initialFocus` type. */
export type TourStepInitialFocus =
  | boolean
  | { readonly current: HTMLElement | null }
  | ((openType: string) => void | boolean | HTMLElement | null)

export type TourStep<Data = unknown> = CoreTourStep<Data, TourTarget, TourStepInitialFocus>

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

export interface TourChangeEventDetails {
  reason: TourOpenChangeReason
  event: Event
  trigger: Element | undefined
  cancel(): void
  allowPropagation(): void
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface TourStepChangeEventDetails {
  reason: TourStepChangeReason
  event: Event
  trigger: Element | undefined
  index: number
  count: number
  cancel(): void
  allowPropagation(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface TourRootActions {
  start: (stepId?: string) => void
  next: () => void
  previous: () => void
  goTo: (stepId: string) => void
  close: () => void
  unmount: () => void
}

type AnyStep = Record<string, unknown> & { initialFocus?: unknown }

const originals = new WeakMap<object, AnyStep>()
/** A step whose `initialFocus` is a ref or a component instance reads it when the focus moves. */
function resolvedStep(step: AnyStep): AnyStep {
  const focus = step.initialFocus
  if (focus == null || typeof focus === 'boolean') return step
  const copy = { ...step, initialFocus: focusTarget(focus) }
  originals.set(copy, step)
  return copy
}

const selectShown = (state: { shownStepId: string | null }) => state.shownStepId
const selectOpen = (state: { open: boolean }) => state.open
const selectMounted = (state: { mounted: boolean }) => state.mounted

export interface TourRootProps {
  steps: readonly TourStep<any>[]
  actionsRef?: { current: TourRootActions | null } | undefined
  onOpenChange?: ((open: boolean, details: TourChangeEventDetails) => void) | undefined
  onStepChange?: ((stepId: string, details: TourStepChangeEventDetails) => void) | undefined
}

/** The function child: the Root's default slot, called with the shown step. */
export interface TourRootSlots {
  default?: (args: TourChildRenderArgs<any>) => VNode[]
}

const tourRoot: RootCapability<TourRootProps, TourRootSlots> = {
  props: {},
  before(props, attrs) {
    const steps = computed(() => (props.steps as AnyStep[] | undefined)?.map(resolvedStep))
    const onStepChange = modelChange(props, attrs, 'step')
    return () => ({ steps: steps.value, onStepChange })
  },
  setup(instance) {
    const shown = useSelect(instance, selectShown)
    const open = useSelect(instance, selectOpen)
    const mounted = useSelect(instance, selectMounted)
    onUpdated(() => (awakeApi(instance) as TourRuntime | undefined)?.commit())
    return {
      attrs: (attrs) => attrs,
      after: () => [],
      slot: (children) => {
        void mounted.value
        const args = tourChildArgs(
          { shownStepId: shown.value, open: open.value },
          instance.options as TourOptions,
        )
        const step = args.step && (originals.get(args.step) ?? args.step)
        return children?.({ ...args, step })
      },
    }
  },
}

const stated: PartLife = () => ({ children: (slot) => slot && withState(slot) })

const texted = (name: TourTextSlot): PartLife => {
  const select = (state: TourView, options: TourOptions) => tourText(name, state, options)
  return (instance) => {
    const text = useOption(instance, select)
    return {
      children: (slot) => (slot ? withState(slot) : () => [createTextVNode(text.value)]),
    }
  }
}

type Parts = PopupParts<typeof tourPrimitive, typeof tourTags, TourRootProps, TourRootSlots>

const parts = anchoredPopupParts(
  tourPrimitive,
  tourTags,
  'Tour',
  {},
  {
    capability: tourRoot,
    stateSlots: true,
    lives: {
      backdrop: stated,
      spotlight: stated,
      arrow: stated,
      progress: texted('progress'),
      previous: texted('previous'),
      next: texted('next'),
      skip: texted('skip'),
      close: texted('close'),
    },
  },
)

export const TourRoot: Parts['Root'] = parts.Root
export const TourTrigger: Parts['Trigger'] = parts.Trigger
export const TourPortal: Parts['Portal'] = parts.Portal
export const TourBackdrop: Parts['Backdrop'] = parts.Backdrop
export const TourSpotlight: Parts['Spotlight'] = parts.Spotlight
export const TourPositioner: Parts['Positioner'] = parts.Positioner
export const TourPopup: Parts['Popup'] = parts.Popup
export const TourArrow: Parts['Arrow'] = parts.Arrow
export const TourTitle: Parts['Title'] = parts.Title
export const TourDescription: Parts['Description'] = parts.Description
export const TourProgress: Parts['Progress'] = parts.Progress
export const TourPrevious: Parts['Previous'] = parts.Previous
export const TourNext: Parts['Next'] = parts.Next
export const TourSkip: Parts['Skip'] = parts.Skip
export const TourClose: Parts['Close'] = parts.Close

export { TourHandle, createTourHandle }

export const Tour: {
  Root: typeof TourRoot
  Trigger: typeof TourTrigger
  Portal: typeof TourPortal
  Backdrop: typeof TourBackdrop
  Spotlight: typeof TourSpotlight
  Positioner: typeof TourPositioner
  Popup: typeof TourPopup
  Arrow: typeof TourArrow
  Title: typeof TourTitle
  Description: typeof TourDescription
  Progress: typeof TourProgress
  Previous: typeof TourPrevious
  Next: typeof TourNext
  Skip: typeof TourSkip
  Close: typeof TourClose
  Handle: typeof TourHandle
  createHandle: typeof createTourHandle
} = {
  Root: TourRoot,
  Trigger: TourTrigger,
  Portal: TourPortal,
  Backdrop: TourBackdrop,
  Spotlight: TourSpotlight,
  Positioner: TourPositioner,
  Popup: TourPopup,
  Arrow: TourArrow,
  Title: TourTitle,
  Description: TourDescription,
  Progress: TourProgress,
  Previous: TourPrevious,
  Next: TourNext,
  Skip: TourSkip,
  Close: TourClose,
  Handle: TourHandle,
  createHandle: createTourHandle,
}
