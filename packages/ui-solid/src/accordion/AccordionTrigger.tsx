import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import { withProps } from '../internals/withProps'
import { useAccordionItemInstance } from './AccordionItem'
import type { AccordionItemState } from './AccordionItem'

/**
 * A button that opens and closes the corresponding panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionTrigger(props: AccordionTriggerProps): JSX.Element {
  // An empty `id` takes the generated one, which labels the panel.
  const own = withProps(props, { id: { get: () => props.id || undefined, enumerable: true } })
  return usePart(useAccordionItemInstance(), 'trigger', own, 'button')
}

export interface AccordionTriggerState extends AccordionItemState {}

export interface AccordionTriggerProps
  extends
    PartProps<AccordionTriggerState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace AccordionTrigger {
  export type State = AccordionTriggerState
  export type Props = AccordionTriggerProps
}
