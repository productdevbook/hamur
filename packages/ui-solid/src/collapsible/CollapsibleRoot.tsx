import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { CollapsibleChangeEventDetails } from '@hamur/ui-core'
import { collapsiblePrimitive, collapsibleTags } from '@hamur/ui-dom/collapsible'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const parts = createParts(collapsiblePrimitive, collapsibleTags)

/**
 * Groups all parts of the collapsible.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Collapsible](https://base-ui.com/react/components/collapsible)
 */
export function CollapsibleRoot(props: CollapsibleRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface CollapsibleRootState {
  /** Whether the collapsible panel is currently open. */
  open: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
}

export type CollapsibleRootChangeEventDetails = CollapsibleChangeEventDetails
export type CollapsibleRootChangeEventReason = CollapsibleChangeEventDetails['reason']

export interface CollapsibleRootProps
  extends
    PartProps<CollapsibleRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the collapsible panel is currently open.
   *
   * To render an uncontrolled collapsible, use the `defaultOpen` prop instead.
   */
  open?: boolean | undefined
  /**
   * Whether the collapsible panel is initially open.
   *
   * To render a controlled collapsible, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the panel is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: CollapsibleRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace CollapsibleRoot {
  export type State = CollapsibleRootState
  export type Props = CollapsibleRootProps
  export type ChangeEventReason = CollapsibleRootChangeEventReason
  export type ChangeEventDetails = CollapsibleRootChangeEventDetails
}
