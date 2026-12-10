import { merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styleToString } from '@hamur/ui-core'
import {
  collapsiblePrimitive,
  collapsibleTags,
  getCollapsiblePanelAnimationOverride,
} from '@hamur/ui-dom/collapsible'
import type { PartProps } from '../internals/Element'
import { usePart, useRootInstance } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { CollapsibleRootState } from './CollapsibleRoot'

/**
 * A panel with the collapsible contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Collapsible](https://base-ui.com/react/components/collapsible)
 */
export function CollapsiblePanel(props: CollapsiblePanelProps): JSX.Element {
  const instance = useRootInstance(collapsiblePrimitive, 'Collapsible')
  const part = merge(omit(props, 'id'), {
    get id() {
      return props.id || undefined
    },
    style(state: CollapsiblePanelState) {
      const own = typeof props.style === 'function' ? props.style(state) : props.style
      if (!getCollapsiblePanelAnimationOverride(instance)) return own
      const text = typeof own === 'object' && own ? styleToString(own) : own
      return text ? `${text};animation-name:none` : 'animation-name:none'
    },
  })
  return usePart(instance, 'panel', part as UsePartProps, collapsibleTags.panel)
}

export interface CollapsiblePanelState extends CollapsibleRootState {}

export interface CollapsiblePanelProps
  extends
    PartProps<CollapsiblePanelState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * Allows the browser's built-in page search to find and expand the panel contents.
   *
   * Overrides the `keepMounted` prop and uses `hidden="until-found"` to hide the element
   * without removing it from the DOM.
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while the panel is closed.
   * This prop is ignored when `hiddenUntilFound` is used.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * The id of the panel.
   */
  id?: string | undefined
}

export namespace CollapsiblePanel {
  export type State = CollapsiblePanelState
  export type Props = CollapsiblePanelProps
}
