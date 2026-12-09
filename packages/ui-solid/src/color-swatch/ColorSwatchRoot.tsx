import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { Color, ColorSwatchLabels } from '@hamur/ui-core'
import { colorSwatchPrimitive, colorSwatchTags } from '@hamur/ui-dom/color-swatch'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { useFormatLocale } from '../internals/range'
import { useOptionalColorPickerRootContext } from '../color-picker/context'

const parts = createParts(colorSwatchPrimitive, colorSwatchTags, undefined, (props) => {
  const picker = useOptionalColorPickerRootContext()
  // The transparency percentage is formatted in en-US while hydrating when no locale is given.
  const formatLocale = useFormatLocale(() => props.locale)
  return () => ({ picker: picker?.model, formatLocale: formatLocale() })
})

/**
 * An image of one color, named by the color's description. Inside `ColorPicker.Root` it shows
 * the picker's color unless `color` is given.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Swatch](https://base-ui.com/react/components/color-swatch)
 */
export function ColorSwatchRoot(props: ColorSwatchRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface ColorSwatchRootState {
  /**
   * Whether there is no color.
   */
  empty: boolean
  /**
   * Whether the color's alpha is below 1.
   */
  transparent: boolean
}

export interface ColorSwatchRootProps
  extends
    PartProps<ColorSwatchRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children' | 'color'> {
  /**
   * The color, any CSS color string, or `null` for no color. Inside `ColorPicker.Root` the
   * picker's color by default.
   */
  color?: string | null | undefined
  /**
   * The color name words and the name of no color, in English by default. Inside
   * `ColorPicker.Root` the picker's.
   */
  labels?: Partial<ColorSwatchLabels> | undefined
  /**
   * Names the color in place of the generated name. Inside `ColorPicker.Root` the picker's.
   */
  getColorName?: ((color: Color) => string) | undefined
  /**
   * The locale of the transparency percentage. Defaults to the user's runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
}

export namespace ColorSwatchRoot {
  export type State = ColorSwatchRootState
  export type Props = ColorSwatchRootProps
  export type Labels = ColorSwatchLabels
}
