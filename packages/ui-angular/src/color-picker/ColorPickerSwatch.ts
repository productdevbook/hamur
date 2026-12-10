import { Directive } from '@angular/core'
import { colorSwatchPrimitive } from '@hamur/ui-dom/color-swatch'
import { ColorSwatchRoot } from '../color-swatch/parts'
import { providePrimitive } from '../internals/primitive'

/** The picker's color as an image: `ColorSwatch.Root`. Apply it to a `div`. */
@Directive({
  selector: '[hamurColorPickerSwatch]',
  exportAs: 'hamurColorPickerSwatch',
  providers: [providePrimitive(colorSwatchPrimitive)],
})
export class ColorPickerSwatch extends ColorSwatchRoot {}
