import type { ColorSwatchLabels } from '@hamur/ui-core'
import { colorSwatchPrimitive, colorSwatchTags } from '@hamur/ui-dom/color-swatch'
import { createParts } from '../primitive'
import type { RootCapability, WithProps } from '../primitive'
import { useFormatLocale } from '../server'
import { useColorPickerRootContext } from '../color-picker/context'

export interface ColorSwatchRootState {
  /** Whether there is no color. */
  empty: boolean
  /** Whether the color's alpha is below 1. */
  transparent: boolean
}

export type ColorSwatchRootLabels = ColorSwatchLabels

export const ColorSwatchRootDataAttributes = {
  empty: 'data-empty',
  transparent: 'data-transparent',
} as const
export const ColorSwatchRootCssVariables = {
  color: '--color',
  colorOpaque: '--color-opaque',
} as const

/**
 * The picker the swatch is placed within and the locale its transparency is formatted in (en-US
 * while hydrating when none is given). `aria-label` and `aria-labelledby` are the part's internal
 * props: it reads them from the author's attributes.
 */
const colorSwatchRoot: RootCapability = {
  props: {},
  before(props) {
    const picker = useColorPickerRootContext(true)
    const locale = useFormatLocale(() => props.locale as Intl.LocalesArgument | undefined)
    return () => ({ picker: picker?.model, formatLocale: locale.value })
  },
  setup: (_instance, _props, attrs) => ({
    attrs: (rest) => rest,
    after: () => [],
    props: (props) =>
      new Proxy(props, {
        get: (target, key) =>
          key === 'ariaLabel'
            ? attrs['aria-label']
            : key === 'ariaLabelledby'
              ? attrs['aria-labelledby']
              : target[key as string],
      }),
  }),
}

const parts = createParts(colorSwatchPrimitive, colorSwatchTags, colorSwatchRoot)

/**
 * An image of one color, named by the color's description. Inside `ColorPicker.Root` it shows
 * the picker's color unless `color` is given.
 * Renders a `<div>` element.
 */
export const ColorSwatchRoot: WithProps<
  typeof parts.Root,
  {
    /** The color, any CSS color string, or `null` for no color. */
    color?: string | null | undefined
  }
> = parts.Root

export const ColorSwatch = {
  Root: ColorSwatchRoot,
}
