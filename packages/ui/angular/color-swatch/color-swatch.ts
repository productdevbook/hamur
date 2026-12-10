import { Directive, computed, input } from '@angular/core'
import { ColorSwatchRoot as ColorSwatchRootPrimitive } from '@hamur/ui-angular/color-swatch'
import { colorSwatchClassName } from '../../styles/color-swatch.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10).

/** `<div uiColorSwatch color="#3366ff">`; without `color` inside a picker it shows the picker's. */
@Directive({
  selector: '[uiColorSwatch]',
  hostDirectives: [
    {
      directive: ColorSwatchRootPrimitive,
      inputs: ['color', 'labels', 'getColorName', 'locale', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-swatch', '[class]': 'computedClass()' },
})
class ColorSwatch {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(colorSwatchClassName, this.userClass()))
}

export { ColorSwatch }
