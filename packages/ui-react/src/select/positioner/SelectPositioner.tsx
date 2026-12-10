'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  Align,
  Side,
  UseAnchorPositioningSharedParameters,
} from '../../internals/useAnchorPositioning'
import { selectParts } from '../root/SelectRoot'

/**
 * Positions the select popup.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export const SelectPositioner =
  selectParts.Positioner as unknown as React.ForwardRefExoticComponent<
    Omit<SelectPositioner.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface SelectPositionerState {
  /**
   * Whether the component is open.
   */
  open: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side | 'none'
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
}

export interface SelectPositionerProps
  extends UseAnchorPositioningSharedParameters, BaseUIComponentProps<'div', SelectPositionerState> {
  /**
   * Whether the positioner overlaps the trigger so the selected item's text is aligned with the trigger's value text. This only applies to mouse input and is automatically disabled if there is not enough space.
   * @default true
   */
  alignItemWithTrigger?: boolean | undefined
}

export namespace SelectPositioner {
  export type State = SelectPositionerState
  export type Props = SelectPositionerProps
}
