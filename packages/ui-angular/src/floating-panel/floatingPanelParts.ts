import { ElementRef, afterEveryRender, inject, untracked } from '@angular/core'
import type { OutputEmitterRef } from '@angular/core'
import { useObservedAttribute } from '../internals/labelableHooks'
import { injectRoot, instanceOf } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { floatingPanelPrimitive } from '@hamur/ui-dom/floating-panel'
import type { FloatingPanelRuntime } from '@hamur/ui-dom/floating-panel'
import { injectSsrState } from '../internals/ssr'
import { useTriggerText } from '../internals/triggerText'
import type {
  FloatingPanelBoundaryInput,
  FloatingPanelPositionChangeEvent,
  FloatingPanelSizeChangeEvent,
  FloatingPanelStageChangeEvent,
} from './types'

const boundaryOf = (boundary: FloatingPanelBoundaryInput) =>
  boundary instanceof ElementRef ? boundary.nativeElement : boundary

/** The geometry and stage callbacks are outputs, and the boundary may be an `ElementRef`. */
export function injectFloatingPanelRoot(owner: {
  boundary(): FloatingPanelBoundaryInput
  positionChange: OutputEmitterRef<FloatingPanelPositionChangeEvent>
  positionCommitted: OutputEmitterRef<FloatingPanelPositionChangeEvent>
  sizeChange: OutputEmitterRef<FloatingPanelSizeChangeEvent>
  sizeCommitted: OutputEmitterRef<FloatingPanelSizeChangeEvent>
  stageChange: OutputEmitterRef<FloatingPanelStageChangeEvent>
}): PartHooks {
  return {
    options: () => ({
      boundary: boundaryOf(owner.boundary()),
      onPositionChange: (position: never, details: never) =>
        owner.positionChange.emit({ position, details }),
      onPositionCommitted: (position: never, details: never) =>
        owner.positionCommitted.emit({ position, details }),
      onSizeChange: (size: never, details: never) => owner.sizeChange.emit({ size, details }),
      onSizeCommitted: (size: never, details: never) => owner.sizeCommitted.emit({ size, details }),
      onStageChange: (stage: never, details: never) => owner.stageChange.emit({ stage, details }),
    }),
  }
}

/**
 * Maximize and Minimize: the text of the content names the toggle before the first commit, and
 * the template's `aria-label` and `aria-labelledby` replace the `labels` default.
 */
export function injectFloatingPanelToggle(_owner: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const text = useTriggerText(host)
  const labelledBy = useObservedAttribute(host, 'aria-labelledby')
  return {
    props: (authored) => ({
      text: text(),
      'aria-label': authored?.['aria-label'],
      'aria-labelledby': labelledBy() ?? authored?.['aria-labelledby'],
    }),
  }
}

/** The Popup enters the document placed, as a rendered element does: a centred panel is inserted at `left: 50%`. */
export function injectFloatingPanelPopup(_owner: object): PartHooks {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement
  const instance = untracked(() => instanceOf(injectRoot(floatingPanelPrimitive)))
  const props = {}
  const tracker = { read: (cell: { get(): unknown }) => cell.get() }
  const style = (
    instance.part('popup' as never, props as never).evaluate(props as never, tracker as never) as {
      attrs: Record<string, string | undefined>
    }
  ).attrs.style
  if (style) host.setAttribute('style', style)
  if (!injectSsrState().server) {
    const root = injectRoot(floatingPanelPrimitive)
    afterEveryRender(() => {
      const current = instanceOf(root)
      const { controller } = current.api as unknown as FloatingPanelRuntime
      const { box } = current.state as unknown as { box: { rendered: unknown } }
      controller.sync((box.rendered ?? controller.getSnapshot()) as never)
    })
  }
  return {}
}
