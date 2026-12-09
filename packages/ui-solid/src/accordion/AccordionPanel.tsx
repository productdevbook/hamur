import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styleToString } from '@hamur/ui-core'
import type { CollapsibleTransitionStatus } from '@hamur/ui-core'
import { getAccordionPanelAnimationOverride } from '@hamur/ui-dom/accordion'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useAccordionItemInstance } from './AccordionItem'
import type { AccordionItemState } from './AccordionItem'

/**
 * A collapsible panel with the accordion item contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionPanel(props: AccordionPanelProps): JSX.Element {
  const instance = useAccordionItemInstance()
  const part = merge(props, {
    // An empty or undefined `id` takes the generated one, which the trigger references.
    get id() {
      return props.id || undefined
    },
    // The temporary `animation-name: none` wins over the author's inline styles.
    style(state: AccordionPanelState) {
      const own = typeof props.style === 'function' ? props.style(state) : props.style
      if (!getAccordionPanelAnimationOverride(instance)) return own
      const text = typeof own === 'object' && own ? styleToString(own) : own
      return text ? `${text};animation-name:none` : 'animation-name:none'
    },
  })
  return usePart(instance, 'panel', part as UsePartProps, 'div')
}

export interface AccordionPanelState extends AccordionItemState {
  /** The transition status of the component. */
  transitionStatus: CollapsibleTransitionStatus
}

export interface AccordionPanelProps
  extends
    PartProps<AccordionPanelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * The id of the panel.
   */
  id?: string | undefined
  /**
   * Allows the browser's built-in page search to find and expand the panel contents.
   *
   * Overrides the `keepMounted` prop and uses `hidden="until-found"`
   * to hide the element without removing it from the DOM.
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while the panel is closed.
   * This prop is ignored when `hiddenUntilFound` is used.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace AccordionPanel {
  export type State = AccordionPanelState
  export type Props = AccordionPanelProps
}
