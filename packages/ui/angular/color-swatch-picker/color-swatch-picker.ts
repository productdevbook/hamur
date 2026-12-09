import { Directive, computed, input } from '@angular/core'
import {
  ColorSwatchPickerItem as ColorSwatchPickerItemPrimitive,
  ColorSwatchPickerRoot as ColorSwatchPickerRootPrimitive,
} from '@hamur/ui-angular/color-swatch-picker'
import {
  colorSwatchPickerClassName,
  colorSwatchPickerItemClassName,
} from '../../styles/color-swatch-picker.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10).

/** `<div uiColorSwatchPicker aria-label="Palette" defaultValue="#3366ff">` around the Items. */
@Directive({
  selector: '[uiColorSwatchPicker]',
  hostDirectives: [
    {
      directive: ColorSwatchPickerRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'disabled',
        'readOnly',
        'required',
        'loopFocus',
        'labels',
        'getColorName',
        'locale',
        'name',
        'form',
        'id',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'color-swatch-picker', '[class]': 'computedClass()' },
})
class ColorSwatchPicker {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(colorSwatchPickerClassName, this.userClass()),
  )
}

/** `<span uiColorSwatchPickerItem value="#ef4444">`. */
@Directive({
  selector: '[uiColorSwatchPickerItem]',
  hostDirectives: [
    {
      directive: ColorSwatchPickerItemPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'color-swatch-picker-item', '[class]': 'computedClass()' },
})
class ColorSwatchPickerItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(colorSwatchPickerItemClassName, this.userClass()),
  )
}

export { ColorSwatchPicker, ColorSwatchPickerItem }
