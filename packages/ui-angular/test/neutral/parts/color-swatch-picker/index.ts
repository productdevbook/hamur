import { ColorSwatchPickerItem, ColorSwatchPickerRoot } from '../../../../src/color-swatch-picker'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const ColorSwatchPicker = {
  Root: part(ColorSwatchPickerRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
  }),
  Item: part(ColorSwatchPickerItem, 'span'),
}
