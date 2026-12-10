import { Directive, computed, input } from '@angular/core'
import {
  MeterGroupIndicator as MeterGroupIndicatorPrimitive,
  MeterGroupItem as MeterGroupItemPrimitive,
  MeterGroupItemLabel as MeterGroupItemLabelPrimitive,
  MeterGroupItemValue as MeterGroupItemValuePrimitive,
  MeterGroupLabel as MeterGroupLabelPrimitive,
  MeterGroupRoot as MeterGroupRootPrimitive,
  MeterGroupTrack as MeterGroupTrackPrimitive,
  MeterGroupValue as MeterGroupValuePrimitive,
} from '@hamur/ui-angular/meter-group'
import {
  meterGroupClassName,
  meterGroupIndicatorClassName,
  meterGroupItemClassName,
  meterGroupItemLabelClassName,
  meterGroupItemValueClassName,
  meterGroupLabelClassName,
  meterGroupTrackClassName,
  meterGroupValueClassName,
} from '../../styles/meter-group.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: Base UI's component ID as slug (docs/design/log/meter-group.md, decision 55).
// ItemLabel and ItemValue are Meter's Label and Value under the group's names.

/**
 * `<div uiMeterGroup [value]="[20, 40]">` around a label, a value, a track of indicators and one
 * item per value; it renders only its content, since each indicator and item names its index.
 */
@Directive({
  selector: '[uiMeterGroup]',
  hostDirectives: [
    {
      directive: MeterGroupRootPrimitive,
      inputs: ['value', 'max', 'format', 'locale', 'getAriaValueText', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'meter-group', '[class]': 'computedClass()' },
})
class MeterGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(meterGroupClassName, this.userClass()))
}

@Directive({
  selector: '[uiMeterGroupLabel]',
  hostDirectives: [{ directive: MeterGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'meter-group-label', '[class]': 'computedClass()' },
})
class MeterGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(meterGroupLabelClassName, this.userClass()))
}

/** `<span uiMeterGroupValue>`; Base UI's `children` input takes React's function children. */
@Directive({
  selector: '[uiMeterGroupValue]',
  hostDirectives: [
    { directive: MeterGroupValuePrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'meter-group-value', '[class]': 'computedClass()' },
})
class MeterGroupValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(meterGroupValueClassName, this.userClass()))
}

@Directive({
  selector: '[uiMeterGroupTrack]',
  hostDirectives: [{ directive: MeterGroupTrackPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'meter-group-track', '[class]': 'computedClass()' },
})
class MeterGroupTrack {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(meterGroupTrackClassName, this.userClass()))
}

/** `<div uiMeterGroupIndicator [index]="0">` inside the track, one per value. */
@Directive({
  selector: '[uiMeterGroupIndicator]',
  hostDirectives: [
    { directive: MeterGroupIndicatorPrimitive, inputs: ['index', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'meter-group-indicator', '[class]': 'computedClass()' },
})
class MeterGroupIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(meterGroupIndicatorClassName, this.userClass()),
  )
}

/** `<div uiMeterGroupItem [index]="0">` around its label and value: the value's `meter`. */
@Directive({
  selector: '[uiMeterGroupItem]',
  hostDirectives: [
    { directive: MeterGroupItemPrimitive, inputs: ['index', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'meter-group-item', '[class]': 'computedClass()' },
})
class MeterGroupItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(meterGroupItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiMeterGroupItemLabel]',
  hostDirectives: [
    { directive: MeterGroupItemLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'meter-group-item-label', '[class]': 'computedClass()' },
})
class MeterGroupItemLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(meterGroupItemLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiMeterGroupItemValue]',
  hostDirectives: [
    { directive: MeterGroupItemValuePrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'meter-group-item-value', '[class]': 'computedClass()' },
})
class MeterGroupItemValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(meterGroupItemValueClassName, this.userClass()),
  )
}

export {
  MeterGroup,
  MeterGroupIndicator,
  MeterGroupItem,
  MeterGroupItemLabel,
  MeterGroupItemValue,
  MeterGroupLabel,
  MeterGroupTrack,
  MeterGroupValue,
}
