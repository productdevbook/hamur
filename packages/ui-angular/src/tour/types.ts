import type { ElementRef } from '@angular/core'
import type {
  TourOpenChangeReason,
  TourStep as CoreTourStep,
  TourStepChangeReason,
} from '@hamur/ui-core'
import type { TourVirtualElement } from '@hamur/ui-dom/tour'
import type { TourRuntime } from '@hamur/ui-dom/tour-primitive'

/** A target: a CSS selector, an element, a virtual element, a `{ current }` ref, an `ElementRef` or a getter. */
export type TourTarget =
  | string
  | Element
  | TourVirtualElement
  | { readonly current: Element | null }
  | ElementRef<Element>
  | (() => Element | TourVirtualElement | null | undefined)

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
  preventUnmountOnClose(): void
  readonly isCanceled: boolean
  readonly isPropagationAllowed: boolean
}

export interface TourOpenChangeEvent {
  open: boolean
  details: TourChangeEventDetails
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

export interface TourStepChangeEvent {
  step: string
  details: TourStepChangeEventDetails
}

export interface TourRootActions {
  start: (stepId?: string) => void
  next: () => void
  previous: () => void
  goTo: (stepId: string) => void
  close: () => void
  unmount: () => void
}

export type TourStore = TourRuntime['store']
