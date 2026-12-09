import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useAccordionItemInstance } from './AccordionItem'
import type { AccordionItemState } from './AccordionItem'

/**
 * A heading that labels the corresponding panel.
 * Renders an `<h3>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionHeader(props: AccordionHeaderProps): JSX.Element {
  return usePart(useAccordionItemInstance(), 'header', props as UsePartProps, 'h3')
}

export interface AccordionHeaderState extends AccordionItemState {}

export interface AccordionHeaderProps
  extends
    PartProps<AccordionHeaderState>,
    Omit<JSX.HTMLAttributes<HTMLHeadingElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace AccordionHeader {
  export type State = AccordionHeaderState
  export type Props = AccordionHeaderProps
}
