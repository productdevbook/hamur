import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ColorFormat } from '@hamur/ui-core'
import { colorPickerInputPrimitive, colorPickerInputTags } from '@hamur/ui-dom/color-picker'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { scopeOf } from './context'

// Whether the application names the input: it keeps `labels.input` otherwise.
const named: RootCapability = (_instance, _options, props) => ({
  props: merge(props, {
    get named() {
      return props['aria-label'] != null || props['aria-labelledby'] != null
    },
  }),
})

const parts = createParts(colorPickerInputPrimitive, colorPickerInputTags, named, scopeOf)

/**
 * A text input for the whole color in a format. The text is committed on Enter, on blur and on a
 * paste; empty text clears the color, and text that does not parse is restored on blur. Escape
 * restores edited text.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */

export function ColorPickerInput(props: ColorPickerInputProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface ColorPickerInputState {
  /**
   * Whether the text does not parse as a color.
   */
  invalid: boolean
  /**
   * Whether the input has focus.
   */
  focused: boolean
}

export interface ColorPickerInputProps
  extends
    PartProps<ColorPickerInputState>,
    Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The format the input shows. The Root's by default.
   */
  format?: ColorFormat | undefined
}

export namespace ColorPickerInput {
  export type State = ColorPickerInputState
  export type Props = ColorPickerInputProps
}
