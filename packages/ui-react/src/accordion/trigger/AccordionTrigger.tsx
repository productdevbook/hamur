'use client'
import type * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import type { AccordionItemState } from '../item/AccordionItem'
import { useAccordionItemInstance } from '../item/AccordionItem'

/**
 * A button that opens and closes the corresponding panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionTrigger(
  componentProps: AccordionTrigger.Props,
): React.ReactElement | null {
  const instance = useAccordionItemInstance()
  // An empty `id` takes the generated one, which labels the panel.
  const id = useBaseUiId(componentProps.id || undefined)
  return usePart(instance, 'trigger', { ...componentProps, id }, 'button')
}

export interface AccordionTriggerState extends AccordionItemState {}

export interface AccordionTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', AccordionTriggerState> {}

export namespace AccordionTrigger {
  export type State = AccordionTriggerState
  export type Props = AccordionTriggerProps
}
