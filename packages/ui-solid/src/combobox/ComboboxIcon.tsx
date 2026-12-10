import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { comboboxIconGlyph } from '@hamur/ui-dom/combobox-primitive'
import type { PartProps } from '../internals/Element'
import { parts } from './ComboboxRoot'

export interface ComboboxIconState {
  open: boolean
}

export interface ComboboxIconProps extends PartProps<ComboboxIconState> {
  [attribute: string]: any
}

/**
 * An icon that indicates that the trigger button opens a popup.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxIcon(props: ComboboxIconProps): JSX.Element {
  return createComponent(
    parts.Icon,
    merge(props, {
      get children() {
        return props.children ?? comboboxIconGlyph
      },
    }) as never,
  )
}
