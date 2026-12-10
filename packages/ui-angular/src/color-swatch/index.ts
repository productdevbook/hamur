import type { ColorSwatchLabels } from '@hamur/ui-core'
import { ColorSwatchRoot } from './parts'

export { ColorSwatchRoot }
export type { ColorSwatchRootState } from './parts'
export type { ColorSwatchLabels }

/** Every part of the color swatch, for `imports: [ColorSwatch]`. */
export const ColorSwatch = [ColorSwatchRoot] as const
