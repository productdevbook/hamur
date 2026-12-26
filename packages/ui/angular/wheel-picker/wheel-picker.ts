import { Directive, computed, input } from '@angular/core'
import {
  WheelPickerRoot as WheelPickerRootPrimitive,
  WheelPickerColumnLabel as WheelPickerColumnLabelPrimitive,
  WheelPickerIndicator as WheelPickerIndicatorPrimitive,
  WheelPickerColumn as WheelPickerColumnPrimitive,
  WheelPickerItem as WheelPickerItemPrimitive,
} from '@hamur/ui-angular/wheel-picker'
import {
  wheelPickerClassName,
  wheelPickerColumnLabelClassName,
  wheelPickerIndicatorClassName,
  wheelPickerColumnClassName,
  wheelPickerItemClassName,
} from '../../styles/wheel-picker.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiWheelPicker]',
  hostDirectives: [
    {
      directive: WheelPickerRootPrimitive,
      inputs: ['disabled', 'readOnly', 'actionsRef', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'wheel-picker', '[class]': 'computedClass()' },
})
class WheelPicker {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(wheelPickerClassName, this.userClass()))
}

@Directive({
  selector: '[uiWheelPickerColumnLabel]',
  hostDirectives: [
    { directive: WheelPickerColumnLabelPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'wheel-picker-column-label', '[class]': 'computedClass()' },
})
class WheelPickerColumnLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(wheelPickerColumnLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiWheelPickerIndicator]',
  hostDirectives: [{ directive: WheelPickerIndicatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'wheel-picker-indicator', '[class]': 'computedClass()' },
})
class WheelPickerIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(wheelPickerIndicatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiWheelPickerColumn]',
  hostDirectives: [
    {
      directive: WheelPickerColumnPrimitive,
      inputs: [
        'items',
        'value',
        'defaultValue',
        'disabled',
        'readOnly',
        'name',
        'form',
        'renderBeforeHydration',
        'isItemDisabled',
        'isItemEqualToValue',
        'itemToStringLabel',
        'itemToStringValue',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'wheel-picker-column', '[class]': 'computedClass()' },
})
class WheelPickerColumn {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(wheelPickerColumnClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiWheelPickerItem]',
  hostDirectives: [
    { directive: WheelPickerItemPrimitive, inputs: ['value', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'wheel-picker-item', '[class]': 'computedClass()' },
})
class WheelPickerItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(wheelPickerItemClassName, this.userClass()))
}

export {
  WheelPicker,
  WheelPickerColumn,
  WheelPickerColumnLabel,
  WheelPickerIndicator,
  WheelPickerItem,
}
