import { ElementRef, inject } from '@angular/core'
import type { OutputEmitterRef, Provider } from '@angular/core'
import { segmentGroupIndicatorPrehydrationScript } from '@hamur/ui-dom/segment-group-prehydration'
import { segmentGroupItemPrimitive, segmentGroupPrimitive } from '@hamur/ui-dom/segment-group'
import { derived, injectRoot } from '../internals/primitive'
import type { PartHooks } from '../internals/primitive'
import { LABELABLE, Labelable } from '../internals/labelable'
import { usePrehydrationScript } from '../internals/prehydration'
import { injectRadioRoot } from '../radio/radioParts'
import { injectRadioGroup } from '../radio-group/radioGroupParts'

export function hasListeners(output: OutputEmitterRef<unknown>) {
  const listeners = (output as unknown as { listeners?: unknown }).listeners
  return Array.isArray(listeners) ? listeners.some(Boolean) : listeners !== null
}

/**
 * The Root is RadioGroup's: its Field control and its value. The primitive warns for a controlled
 * value with no handler, which only the template knows (a listener on `valueChange`).
 */
export function injectSegmentGroupRoot(owner: {
  id(): string | undefined
  valueChange: OutputEmitterRef<unknown>
}): PartHooks {
  const group = injectRadioGroup(owner, segmentGroupPrimitive)
  return {
    ...group,
    options: () => ({
      ...group.options!(),
      hasValueChangeHandler: hasListeners(owner.valueChange),
    }),
  }
}

/** The group is the Field's control: an Item takes neither its control id nor its label. */
export const provideSegmentGroupItemLabelable: Provider = {
  provide: LABELABLE,
  useFactory: () => new Labelable(inject(LABELABLE, { skipSelf: true, optional: true }), false),
}

/** An Item is a Radio of the SegmentGroup: it links its group as a Radio does, and throws without one. */
export function injectSegmentGroupItem(owner: {
  value(): unknown
  disabled(): boolean
}): PartHooks {
  injectRoot(segmentGroupPrimitive)
  return injectRadioRoot(owner, segmentGroupItemPrimitive, segmentGroupPrimitive)
}

export type { SegmentGroupIndicatorState } from '@hamur/ui-dom/segment-group'

/** The server cannot measure the Item: the script places the Indicator before the client does. */
export function injectSegmentGroupIndicator(owner: {
  renderBeforeHydration(): boolean
}): PartHooks {
  const checked = derived(
    injectRoot(segmentGroupPrimitive),
    (instance, tracker) => instance.view(tracker).state['value'] != null,
  )
  usePrehydrationScript(
    inject<ElementRef<HTMLElement>>(ElementRef).nativeElement,
    segmentGroupIndicatorPrehydrationScript,
    () => owner.renderBeforeHydration() && checked().value,
  )
  return {}
}
