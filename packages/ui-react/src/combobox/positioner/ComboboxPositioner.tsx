'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import type {
  Align,
  Side,
  UseAnchorPositioningSharedParameters,
} from '../../internals/useAnchorPositioning'
import { comboboxParts } from '../root/ComboboxRoot'
import { ComboboxPositionerContext, ComboboxPositionerRequired } from './ComboboxPositionerContext'

const Positioner = comboboxParts.Positioner

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxPositioner(
  props: ComboboxPositioner.Props & React.RefAttributes<HTMLDivElement>,
) {
  return (
    <ComboboxPositionerContext.Provider value>
      <ComboboxPositionerRequired.Provider value>
        <Positioner {...props} />
      </ComboboxPositionerRequired.Provider>
    </ComboboxPositionerContext.Provider>
  )
}

export interface ComboboxPositionerState {
  /**
   * Whether the popup is currently open.
   */
  open: boolean
  /**
   * The side of the anchor the component is placed on.
   */
  side: Side
  /**
   * The alignment of the component relative to the anchor.
   */
  align: Align
  /**
   * Whether the anchor element is hidden.
   */
  anchorHidden: boolean
  /**
   * Whether there are no items to display.
   */
  empty: boolean
}

export interface ComboboxPositionerProps
  extends
    UseAnchorPositioningSharedParameters,
    BaseUIComponentProps<'div', ComboboxPositionerState> {}

export namespace ComboboxPositioner {
  export type State = ComboboxPositionerState
  export type Props = ComboboxPositionerProps
}
