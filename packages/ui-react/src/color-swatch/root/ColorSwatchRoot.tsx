'use client'
import type * as React from 'react'
import type { Color, ColorSwatchLabels } from '@hamur/ui-core'
import { colorSwatchPrimitive, colorSwatchTags } from '@hamur/ui-dom/color-swatch'
import type { BaseUIComponentProps } from '../../internals/types'
import { createParts } from '../../internals/primitive'
import { useFormatLocale } from '../../utils/useFormatLocale'
import { useColorPickerBinding } from '../../color-picker/utils/colorPickerParts'

const parts = createParts(colorSwatchPrimitive, colorSwatchTags)

/**
 * An image of one color, named by the color's description. Inside `ColorPicker.Root` it shows
 * the picker's color unless `color` is given.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Color Swatch](https://base-ui.com/react/components/color-swatch)
 */
export const ColorSwatchRoot = function ColorSwatchRoot(props: ColorSwatchRoot.Props) {
  const picker = useColorPickerBinding()
  // The transparency percentage is formatted in en-US while hydrating when no locale is given.
  const formatLocale = useFormatLocale(props.locale)
  return <parts.Root {...(props as object)} picker={picker?.model} formatLocale={formatLocale} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<ColorSwatchRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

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

export interface ColorSwatchRootProps extends BaseUIComponentProps<'div', ColorSwatchRootState> {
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
