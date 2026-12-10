import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import type { AnchorPositioningProps } from '../internals/popups/positionerProps'
import { parts } from './SelectRoot'

export interface SelectPositionerState {
  /** Whether the select popup is currently open. */
  open: boolean
  /** The side of the anchor the component is placed on. */
  side: string
  /** The alignment of the component relative to the anchor. */
  align: string
  /** Whether the anchor element is hidden. */
  anchorHidden: boolean
}

export interface SelectPositionerProps
  extends PartProps<SelectPositionerState>, AnchorPositioningProps {
  /**
   * Whether the positioner overlaps trigger so the selected item's text is aligned with the trigger's value text. This only applies to mouse input and is automatically disabled if there is not enough space.
   * @default true
   */
  alignItemWithTrigger?: boolean | undefined
  [attribute: string]: any
}

/**
 * Positions the select popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectPositioner(props: SelectPositionerProps): JSX.Element {
  return createComponent(parts.Positioner, props as never)
}
