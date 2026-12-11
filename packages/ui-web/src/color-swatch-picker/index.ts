import {
  ColorSwatchPickerFieldLink,
  colorSwatchPickerPrimitive,
  colorSwatchPickerTags,
} from '@hamur/ui-dom/color-swatch-picker'
import { followPicker, pickerScope } from '../internals/color-picker-scope'
import type { PickerScope } from '../internals/color-picker-scope'
import { groupRoot, isRtl } from '../internals/field'
import { authorLabels } from '../internals/labels'
import { listForm } from '../internals/list-form'
import { attributeOption } from '../internals/own-parts'
import { defineParts } from '../internals/primitive'

const group = groupRoot(ColorSwatchPickerFieldLink, {
  legend: true,
  scoped: false,
  groupField: true,
})

const startValue = attributeOption('value', 'defaultValue')

const parts = defineParts(colorSwatchPickerPrimitive, colorSwatchPickerTags, {
  formAssociated: true,
  form: listForm({ slots: ['input'], main: 'input' }),
  parts: {
    root: {
      groupField: true,
      options(host) {
        const picker = pickerScope(host)?.value as PickerScope | undefined
        return {
          direction: isRtl(host) ? 'rtl' : 'ltr',
          ...startValue(host),
          picker: picker?.model,
          pickerActions: picker?.actions,
        }
      },
      // Inside a picker the picker is the Field's control: the group links no Field.
      bind(element, instance, part) {
        const stop = followPicker(part.host, part.refresh)
        const unlink = pickerScope(part.host) ? undefined : group.bind?.(element, instance, part)
        return () => {
          unlink?.()
          stop()
        }
      },
    },
    item: { options: authorLabels },
  },
})

/**
 * A radio group of preset colors, checked by parsed equality: `<hamur-color-swatch-picker>` around
 * `<hamur-color-swatch-picker-item>`s. Outside a `<hamur-color-picker>` the root is
 * form-associated and submits the value under `name` with no hidden input; inside one it reads and
 * sets the picker's color.
 */
export const ColorSwatchPicker = { Root: parts.Root, Item: parts.Item }
