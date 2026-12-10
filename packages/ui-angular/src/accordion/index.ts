import type {
  AccordionChangeEventDetails,
  AccordionItemState,
  AccordionOrientation,
  AccordionRootState,
  AccordionValue,
} from '@hamur/ui-core'
import { AccordionRoot } from './parts'
import { AccordionHeader, AccordionItem, AccordionPanel, AccordionTrigger } from './item'

export { AccordionRoot, AccordionItem, AccordionHeader, AccordionTrigger, AccordionPanel }
export type { AccordionItemState, AccordionOrientation, AccordionRootState, AccordionValue }
export type { AccordionHeaderState, AccordionTriggerState, AccordionPanelState } from './item'
export { injectAccordionItemContext, injectAccordionRootContext } from './context'
export type { AccordionItemContextValue, AccordionRootContextValue } from './context'

export type AccordionRootChangeEventDetails = AccordionChangeEventDetails
export type AccordionItemChangeEventDetails = AccordionChangeEventDetails

export interface AccordionRootValueChangeEvent<Value = any> {
  value: AccordionValue<Value>
  details: AccordionRootChangeEventDetails
}

export interface AccordionItemOpenChangeEvent {
  open: boolean
  details: AccordionItemChangeEventDetails
}

/** Every Accordion part, for a component's `imports`. */
export const Accordion = [
  AccordionRoot,
  AccordionItem,
  AccordionHeader,
  AccordionTrigger,
  AccordionPanel,
] as const
