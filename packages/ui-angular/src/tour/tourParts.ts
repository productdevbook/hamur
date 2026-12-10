import { ElementRef, afterRenderEffect, computed, inject, untracked } from '@angular/core'
import type { Signal } from '@angular/core'
import { awakeApi } from '@hamur/ui-core/primitive/index'
import type { DomTourStep, TourTarget as DomTourTarget } from '@hamur/ui-dom/tour'
import { tourChildArgs, tourPrimitive, tourText } from '@hamur/ui-dom/tour-primitive'
import type {
  TourChildArgs,
  TourOptions,
  TourRuntime,
  TourTextSlot,
} from '@hamur/ui-dom/tour-primitive'
import { useContent } from '../internals/content'
import { injectModel } from '../internals/instanceModel'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import type { TourStep } from './types'

interface Owner {
  [member: string]: any
}

/** Reads an `ElementRef` target as a getter, so dom's resolution reads it again on each lookup. */
const toDomTarget = (target: unknown) =>
  target instanceof ElementRef ? () => target.nativeElement : target

/** The steps as dom reads them: the same objects unless a target is an `ElementRef`. */
function toDomTourSteps(steps: readonly TourStep<any>[]): readonly DomTourStep[] {
  return steps.map((step) =>
    step.target instanceof ElementRef || step.spotlight instanceof ElementRef
      ? ({
          ...step,
          target: toDomTarget(step.target) as DomTourTarget,
          spotlight: step.spotlight === false ? false : toDomTarget(step.spotlight),
        } as DomTourStep)
      : (step as DomTourStep),
  )
}

const views = new WeakMap<object, Signal<TourChildArgs>>()

/**
 * The Root's side the primitive leaves to the renderer: the steps (their targets read as dom
 * does), the step change as the `stepChange` output, the controlled `open` and `step`, and the
 * runtime's commit after each render that changed the shown step or the open state, which moves
 * focus to a step that rendered and resets the view after an unmount.
 */
export function injectTourRoot(owner: Owner): PartHooks {
  const root = injectRoot(tourPrimitive)
  const steps = computed(() => toDomTourSteps(owner.steps()))
  const shown = injectModel(
    root,
    (state) => [state.shownStepId, state.open, state.mounted] as const,
  )
  afterRenderEffect({
    read: () => {
      shown()
      untracked(() => (awakeApi(instanceOf(root)) as TourRuntime | null)?.commit())
    },
  })
  views.set(
    owner,
    computed(() => {
      const [shownStepId, open] = shown().value
      return tourChildArgs({ shownStepId, open }, { steps: owner.steps() } as TourOptions)
    }),
  )
  return {
    options: () => ({
      steps: steps(),
      open: owner.openInput(),
      step: owner.stepInput(),
      onStepChange: (step: string, details: unknown) => owner.stepChange.emit({ step, details }),
    }),
  }
}

/** The shown step, kept through the exit transition, then `null`. */
export function injectTourStep(owner: Owner): Signal<TourStep<any> | null> {
  const view = views.get(owner)!
  return computed(() => view().step as TourStep<any> | null)
}

/** The shown step's index, `-1` with no step. */
export function injectTourIndex(owner: Owner): Signal<number> {
  const view = views.get(owner)!
  return computed(() => view().index)
}

/** The number of steps. */
export function injectTourCount(owner: Owner): Signal<number> {
  const view = views.get(owner)!
  return computed(() => view().count)
}

export function injectTourFirst(owner: Owner): Signal<boolean> {
  const view = views.get(owner)!
  return computed(() => view().first)
}

export function injectTourLast(owner: Owner): Signal<boolean> {
  const view = views.get(owner)!
  return computed(() => view().last)
}

/** Whether the tour is open; `false` as soon as closing starts. */
export function injectTourOpen(owner: Owner): Signal<boolean> {
  const view = views.get(owner)!
  return computed(() => view().open)
}

/** The step model, once the instance exists. */
export function injectTourController() {
  const root = injectRoot(tourPrimitive)
  return () => (instanceOf(root).api as unknown as TourRuntime).controller
}

/**
 * Writes the text of the part, `labels` and the shown step's position, unless the template gave
 * the host content of its own: read once, when the content first renders.
 */
function injectText(slot: TourTextSlot): PartHooks {
  const text = injectModel(injectRoot(tourPrimitive), (state, options) =>
    tourText(slot, state, options),
  )
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  let managed: boolean | undefined
  useContent(
    host,
    () => text().value,
    () => (managed ??= host.childNodes.length === 0),
  )
  return {}
}

export const injectTourProgress = (_owner: object) => injectText('progress')
export const injectTourPrevious = (_owner: object) => injectText('previous')
export const injectTourNext = (_owner: object) => injectText('next')
export const injectTourSkip = (_owner: object) => injectText('skip')
export const injectTourClose = (_owner: object) => injectText('close')
