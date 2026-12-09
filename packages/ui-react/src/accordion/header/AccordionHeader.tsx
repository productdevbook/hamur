'use client'
import type * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { AccordionItemState } from '../item/AccordionItem'
import { useAccordionItemInstance } from '../item/AccordionItem'

/**
 * A heading that labels the corresponding panel.
 * Renders an `<h3>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionHeader(componentProps: AccordionHeader.Props): React.ReactElement | null {
  return usePart(useAccordionItemInstance(), 'header', componentProps, 'h3')
}

export interface AccordionHeaderState extends AccordionItemState {}

export interface AccordionHeaderProps extends BaseUIComponentProps<'h3', AccordionHeaderState> {}

export namespace AccordionHeader {
  export type State = AccordionHeaderState
  export type Props = AccordionHeaderProps
}
