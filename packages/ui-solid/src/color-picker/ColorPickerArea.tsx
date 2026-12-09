import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { ColorChannel } from '@hamur/ui-core'
import { colorPickerAreaPrimitive, colorPickerAreaTags } from '@hamur/ui-dom/color-picker'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { scopeOf } from './context'

const parts = createParts(colorPickerAreaPrimitive, colorPickerAreaTags, undefined, scopeOf)

/**
 * The two-dimensional surface of two channels (saturation by brightness by default). A press
 * sets both channels under the pointer and a drag continues outside it.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Picker](https://base-ui.com/react/components/color-picker)
 */

export function ColorPickerArea(props: ColorPickerAreaProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface ColorPickerAreaState {
  /**
   * Whether a pointer drags on the area.
   */
  dragging: boolean
  /**
   * Whether the color picker is disabled.
   */
  disabled: boolean
  /**
   * Whether the color picker is read-only.
   */
  readOnly: boolean
}

export interface ColorPickerAreaProps
  extends
    PartProps<ColorPickerAreaState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The channel along the x axis. Saturation in `hsv` and `hsl`, chroma in `oklch` by default.
   */
  xChannel?: ColorChannel | undefined
  /**
   * The channel along the y axis. Brightness in `hsv`, lightness in `hsl` and `oklch` by default.
   */
  yChannel?: ColorChannel | undefined
  /**
   * The x channel's step for the arrow keys and the pointer. The channel's own by default.
   */
  xStep?: number | undefined
  /**
   * The y channel's step for the arrow keys and the pointer. The channel's own by default.
   */
  yStep?: number | undefined
  /**
   * The x channel's step with Shift. The channel's own by default.
   */
  xLargeStep?: number | undefined
  /**
   * The y channel's step with Shift and Page Up or Page Down. The channel's own by default.
   */
  yLargeStep?: number | undefined
}

export namespace ColorPickerArea {
  export type State = ColorPickerAreaState
  export type Props = ColorPickerAreaProps
}
