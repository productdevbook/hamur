import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import type { AnchorPositioningProps } from '../internals/popups/positionerProps'
import { parts } from './ComboboxRoot'
import { ComboboxPositionerContext, POSITIONER_CONTEXT } from './store'

export interface ComboboxPositionerState {
  open: boolean
  side: string
  align: string
  anchorHidden: boolean
  empty: boolean
}

export interface ComboboxPositionerProps
  extends PartProps<ComboboxPositionerState>, AnchorPositioningProps {
  [attribute: string]: any
}

/**
 * Positions the popup against the trigger.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxPositioner(props: ComboboxPositionerProps): JSX.Element {
  return createComponent(ComboboxPositionerContext, {
    value: POSITIONER_CONTEXT,
    get children() {
      return createComponent(parts.Positioner, props as never)
    },
  })
}
