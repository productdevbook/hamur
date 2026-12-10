import { createComponent, flush, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  AccordionChangeEventDetails,
  AccordionItemState as CoreAccordionItemState,
} from '@hamur/ui-core'
import {
  accordionItemPrimitive,
  accordionItemTags,
  accordionPrimitive,
} from '@hamur/ui-dom/accordion'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { createParts, instanceContext, useRootInstance } from '../internals/primitive'
import { withProps } from '../internals/withProps'

export const itemParts = createParts(accordionItemPrimitive, accordionItemTags)

// The end of a close is not painted: the measured size is committed with the change.
const RENDERER = {
  flushSync(fn: () => void) {
    fn()
    flush()
  },
}

/** The instance of the Accordion.Item a part is placed within. */
export function useAccordionItemInstance() {
  const instance = useContext(instanceContext(accordionItemPrimitive))
  if (!instance) {
    throw new Error(
      'Base UI: AccordionItemContext is missing. Accordion parts must be placed within <Accordion.Item>.',
    )
  }
  return instance
}

/**
 * Groups an accordion header with the corresponding panel.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionItem(props: AccordionItemProps): JSX.Element {
  const root = useRootInstance(accordionPrimitive, 'Accordion')
  const fallbackValue = useBaseUiId()
  const own = withProps(props, {
    value: { get: () => props.value ?? fallbackValue(), enumerable: true },
    root: { value: root, enumerable: true },
    renderer: { value: RENDERER, enumerable: true },
  })
  return createComponent(itemParts.Root, own as never)
}

export type AccordionItemState = CoreAccordionItemState
export type AccordionItemChangeEventDetails = AccordionChangeEventDetails
export type AccordionItemChangeEventReason = AccordionChangeEventDetails['reason']

export interface AccordionItemProps
  extends
    PartProps<AccordionItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'onChange'> {
  /**
   * A unique value that identifies this accordion item.
   * If no value is provided, a unique ID will be generated automatically.
   * Use when controlling the accordion programmatically, or to set an initial
   * open state.
   */
  value?: any
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Event handler called when the panel is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: AccordionItemChangeEventDetails) => void)
    | undefined
}

export namespace AccordionItem {
  export type State = AccordionItemState
  export type Props = AccordionItemProps
  export type ChangeEventReason = AccordionItemChangeEventReason
  export type ChangeEventDetails = AccordionItemChangeEventDetails
}
