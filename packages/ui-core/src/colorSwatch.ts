import {
  DEFAULT_COLOR_NAME_LABELS,
  getColorCss,
  getColorNameWithTransparency,
  parseColor,
} from './color'
import type { Color, ColorGamut, ColorNameLabels } from './color'

/** The texts of ColorSwatch: the color name words and the name of no color. */
export interface ColorSwatchLabels extends ColorNameLabels {
  noColor: string
}

export const DEFAULT_COLOR_SWATCH_LABELS: ColorSwatchLabels = {
  ...DEFAULT_COLOR_NAME_LABELS,
  noColor: 'No color',
}

export interface ColorSwatchInput {
  /** A color string, a parsed color, or `null` for no color. */
  color: string | Color | null | undefined
  gamut?: ColorGamut | undefined
  labels?: Partial<ColorSwatchLabels> | undefined
  locale?: Intl.LocalesArgument | undefined
  getColorName?: ((color: Color) => string) | undefined
}

export interface ColorSwatchModel {
  /** The parsed color; `null` for no color or a string that does not parse. */
  color: Color | null
  empty: boolean
  /** Whether the color's alpha is below 1. */
  transparent: boolean
  /** `--color`; `transparent` when empty. */
  css: string
  /** `--color-opaque`; `transparent` when empty. */
  cssOpaque: string
  /** The image's name: the color's description, or `labels.noColor`. */
  label: string
}

export function getColorSwatchModel(input: ColorSwatchInput): ColorSwatchModel {
  const color = typeof input.color === 'string' ? parseColor(input.color) : (input.color ?? null)
  const noColor = input.labels?.noColor ?? DEFAULT_COLOR_SWATCH_LABELS.noColor
  if (!color) {
    return {
      color: null,
      empty: true,
      transparent: false,
      css: 'transparent',
      cssOpaque: 'transparent',
      label: noColor,
    }
  }
  return {
    color,
    empty: false,
    transparent: color.alpha < 1,
    css: getColorCss(color, input.gamut),
    cssOpaque: getColorCss({ ...color, alpha: 1 }, input.gamut),
    label: getColorNameWithTransparency(color, input),
  }
}
