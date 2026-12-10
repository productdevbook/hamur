'use client'
import type * as React from 'react'
import { getAccordionPanelAnimationOverride } from '@hamur/ui-dom/accordion'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { resolveStyle } from '../../utils/resolveStyle'
import type { AccordionRoot } from '../root/AccordionRoot'
import type { AccordionItemState } from '../item/AccordionItem'
import { useAccordionItemInstance } from '../item/AccordionItem'

/**
 * A collapsible panel with the accordion item contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Accordion](https://base-ui.com/react/components/accordion)
 */
export function AccordionPanel(componentProps: AccordionPanel.Props): React.ReactElement | null {
  const instance = useAccordionItemInstance()
  const { style } = componentProps
  const props: UsePartProps = {
    ...componentProps,
    // The temporary `animation-name: none` wins over the author's inline styles.
    style: (state: AccordionPanelState) => {
      const override = getAccordionPanelAnimationOverride(instance)
      const own = resolveStyle(style, state)
      return override ? { ...own, ...override } : own
    },
  }
  // An empty or undefined `id` takes the generated one, which the trigger references.
  if (!props.id) delete props.id
  return usePart(instance, 'panel', props, 'div')
}

export interface AccordionPanelState extends AccordionItemState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface AccordionPanelProps
  extends
    BaseUIComponentProps<'div', AccordionPanelState>,
    Pick<AccordionRoot.Props, 'hiddenUntilFound' | 'keepMounted'> {}

export namespace AccordionPanel {
  export type State = AccordionPanelState
  export type Props = AccordionPanelProps
}
