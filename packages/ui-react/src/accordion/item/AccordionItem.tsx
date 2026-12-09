'use client'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import { accordionItemPrimitive, accordionPrimitive } from '@hamur/ui-dom/accordion'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import type { AccordionRootState } from '../root/AccordionRoot'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'

const ItemRoot = createParts(accordionItemPrimitive, { root: 'div' }).Root as React.FC<any>
const RENDERER = { flushSync: ReactDOM.flushSync }
const ItemContext = instanceContext(accordionItemPrimitive)

/**
 * Groups an accordion header with the corresponding panel.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionItem(componentProps: AccordionItem.Props) {
  const root = useRootInstance(instanceContext(accordionPrimitive), 'Accordion')
  const fallbackValue = useBaseUiId()
  return (
    <ItemRoot
      {...componentProps}
      value={componentProps.value ?? fallbackValue}
      root={root}
      renderer={RENDERER}
    />
  )
}

/** The instance of the Accordion.Item a part is placed within. */
export function useAccordionItemInstance(): AnyInstance {
  const instance = React.useContext(ItemContext)
  if (!instance) {
    throw new Error(
      'Base UI: AccordionItemContext is missing. Accordion parts must be placed within <Accordion.Item>.',
    )
  }
  return instance
}

export interface AccordionItemState extends AccordionRootState {
  /**
   * Whether the accordion item's panel is currently hidden.
   */
  hidden: boolean
  /**
   * The item index.
   */
  index: number
  /**
   * Whether the component is open.
   */
  open: boolean
}

export interface AccordionItemProps extends BaseUIComponentProps<'div', AccordionItemState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * A unique value that identifies this accordion item.
   * If no value is provided, a unique ID will be generated automatically.
   * Use when controlling the accordion programmatically, or to set an initial
   * open state.
   * @example
   * ```tsx
   * <Accordion.Root value={['a']}>
   *   <Accordion.Item value="a" /> // initially open
   *   <Accordion.Item value="b" /> // initially closed
   * </Accordion.Root>
   * ```
   */
  value?: any
  /**
   * Event handler called when the panel is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: AccordionItem.ChangeEventDetails) => void)
    | undefined
}

export type AccordionItemChangeEventReason = typeof REASONS.triggerPress | typeof REASONS.none

export type AccordionItemChangeEventDetails =
  BaseUIChangeEventDetails<AccordionItem.ChangeEventReason>

export namespace AccordionItem {
  export type State = AccordionItemState
  export type Props = AccordionItemProps
  export type ChangeEventReason = AccordionItemChangeEventReason
  export type ChangeEventDetails = AccordionItemChangeEventDetails
}
