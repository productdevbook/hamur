export * as Accordion from './index.parts'

export type {
  AccordionRootChangeEventDetails,
  AccordionRootChangeEventReason,
  AccordionRootProps,
  AccordionRootState,
  AccordionValue,
} from './AccordionRoot'
export type {
  AccordionItemChangeEventDetails,
  AccordionItemChangeEventReason,
  AccordionItemProps,
  AccordionItemState,
} from './AccordionItem'
export type { AccordionHeaderProps, AccordionHeaderState } from './AccordionHeader'
export type { AccordionTriggerProps, AccordionTriggerState } from './AccordionTrigger'
export type { AccordionPanelProps, AccordionPanelState } from './AccordionPanel'

export const AccordionRootDataAttributes = {
  /** Present when the accordion is disabled. */
  disabled: 'data-disabled',
  /** Indicates the orientation of the accordion. */
  orientation: 'data-orientation',
} as const

export const AccordionItemDataAttributes = {
  /** Indicates the index of the accordion item. */
  index: 'data-index',
  /** Present when the accordion item is disabled. */
  disabled: 'data-disabled',
  /** Present when the accordion item is open. */
  open: 'data-open',
} as const

export const AccordionHeaderDataAttributes = {
  /** Indicates the index of the accordion item. */
  index: 'data-index',
  /** Present when the accordion item is disabled. */
  disabled: 'data-disabled',
  /** Present when the accordion item is open. */
  open: 'data-open',
} as const

export const AccordionTriggerDataAttributes = {
  /** Indicates the index of the accordion item. */
  index: 'data-index',
  /** Present when the accordion panel is open. */
  panelOpen: 'data-panel-open',
  /** Present when the accordion item is disabled. */
  disabled: 'data-disabled',
} as const

export const AccordionPanelCssVariables = {
  /** The accordion panel's height. */
  accordionPanelHeight: '--accordion-panel-height',
  /** The accordion panel's width. */
  accordionPanelWidth: '--accordion-panel-width',
} as const

export const AccordionPanelDataAttributes = {
  /** Indicates the index of the accordion item. */
  index: 'data-index',
  /** Present when the accordion panel is open. */
  open: 'data-open',
  /** Indicates the orientation of the accordion. */
  orientation: 'data-orientation',
  /** Present when the accordion item is disabled. */
  disabled: 'data-disabled',
  /** Present when the panel begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the panel is animating out. */
  endingStyle: 'data-ending-style',
} as const
