import type { Color, ColorSwatchLabels } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type ColorSwatchRootLabels = ColorSwatchLabels

export interface ColorSwatchRootState {
  /** Whether there is no color. */
  empty: boolean
  /** Whether the color's alpha is below 1. */
  transparent: boolean
}

export interface ColorSwatchRootProps extends PartProps<ColorSwatchRootState> {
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
  /** Names the color in place of the generated name. Inside `ColorPicker.Root` the picker's. */
  getColorName?: ((color: Color) => string) | undefined
  /** The locale of the transparency percentage. Defaults to the user's runtime locale. */
  locale?: Intl.LocalesArgument | undefined
}
