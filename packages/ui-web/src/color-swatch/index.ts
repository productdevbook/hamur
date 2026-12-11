import { colorSwatchPrimitive, colorSwatchTags } from '@hamur/ui-dom/color-swatch'
import { followPicker, pickerScope } from '../internals/color-picker-scope'
import type { PickerScope } from '../internals/color-picker-scope'
import { authorLabels } from '../internals/labels'
import { textAttribute } from '../internals/own-parts'
import { defineParts } from '../internals/primitive'

const colorAttribute = textAttribute('color')

const parts = defineParts(colorSwatchPrimitive, colorSwatchTags, {
  parts: {
    root: {
      options: (host) => ({
        ...authorLabels(host),
        ...colorAttribute(host),
        picker: (pickerScope(host)?.value as PickerScope | undefined)?.model,
      }),
      bind: (_, __, { host, refresh }) => followPicker(host, refresh),
    },
  },
})

/**
 * An image of one color, named by the color's description: `<hamur-color-swatch>`. Inside a
 * `<hamur-color-picker>` it shows the picker's color unless `color` is given.
 */
export const ColorSwatch = { Root: parts.Root }
