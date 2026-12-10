import { ColorSwatchRoot } from '../../../../src/color-swatch'
import type { PartDef } from '../../renderer'

export const ColorSwatch = {
  Root: { kind: 'part', directive: ColorSwatchRoot, tag: 'div', outputs: {} } satisfies PartDef,
}
