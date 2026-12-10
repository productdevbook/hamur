import { Directive, computed, input } from '@angular/core'
import {
  ProgressGroupIndicator as ProgressGroupIndicatorPrimitive,
  ProgressGroupItem as ProgressGroupItemPrimitive,
  ProgressGroupItemLabel as ProgressGroupItemLabelPrimitive,
  ProgressGroupItemValue as ProgressGroupItemValuePrimitive,
  ProgressGroupLabel as ProgressGroupLabelPrimitive,
  ProgressGroupRoot as ProgressGroupRootPrimitive,
  ProgressGroupTrack as ProgressGroupTrackPrimitive,
  ProgressGroupValue as ProgressGroupValuePrimitive,
} from '@hamur/ui-angular/progress-group'
import {
  progressGroupClassName,
  progressGroupIndicatorClassName,
  progressGroupItemClassName,
  progressGroupItemLabelClassName,
  progressGroupItemValueClassName,
  progressGroupLabelClassName,
  progressGroupTrackClassName,
  progressGroupValueClassName,
} from '../../styles/progress-group.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: Base UI's component ID as slug (docs/design/log/meter-group.md, decision 55).
// ItemLabel and ItemValue are Progress's Label and Value under the group's names.

/**
 * `<div uiProgressGroup [value]="[20, 40]">` around a label, a value, a track of indicators and one
 * item per value; it renders only its content, since each indicator and item names its index.
 */
@Directive({
  selector: '[uiProgressGroup]',
  hostDirectives: [
    {
      directive: ProgressGroupRootPrimitive,
      inputs: ['value', 'max', 'format', 'locale', 'getAriaValueText', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'progress-group', '[class]': 'computedClass()' },
})
class ProgressGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(progressGroupClassName, this.userClass()))
}

@Directive({
  selector: '[uiProgressGroupLabel]',
  hostDirectives: [
    { directive: ProgressGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'progress-group-label', '[class]': 'computedClass()' },
})
class ProgressGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(progressGroupLabelClassName, this.userClass()),
  )
}

/** `<span uiProgressGroupValue>`; Base UI's `children` input takes React's function children. */
@Directive({
  selector: '[uiProgressGroupValue]',
  hostDirectives: [
    { directive: ProgressGroupValuePrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'progress-group-value', '[class]': 'computedClass()' },
})
class ProgressGroupValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(progressGroupValueClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiProgressGroupTrack]',
  hostDirectives: [{ directive: ProgressGroupTrackPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'progress-group-track', '[class]': 'computedClass()' },
})
class ProgressGroupTrack {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(progressGroupTrackClassName, this.userClass()),
  )
}

/** `<div uiProgressGroupIndicator [index]="0">` inside the track, one per value. */
@Directive({
  selector: '[uiProgressGroupIndicator]',
  hostDirectives: [
    { directive: ProgressGroupIndicatorPrimitive, inputs: ['index', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'progress-group-indicator', '[class]': 'computedClass()' },
})
class ProgressGroupIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(progressGroupIndicatorClassName, this.userClass()),
  )
}

/** `<div uiProgressGroupItem [index]="0">` around its label and value: the value's `progressbar`. */
@Directive({
  selector: '[uiProgressGroupItem]',
  hostDirectives: [
    { directive: ProgressGroupItemPrimitive, inputs: ['index', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'progress-group-item', '[class]': 'computedClass()' },
})
class ProgressGroupItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(progressGroupItemClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiProgressGroupItemLabel]',
  hostDirectives: [
    { directive: ProgressGroupItemLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'progress-group-item-label', '[class]': 'computedClass()' },
})
class ProgressGroupItemLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(progressGroupItemLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiProgressGroupItemValue]',
  hostDirectives: [
    { directive: ProgressGroupItemValuePrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'progress-group-item-value', '[class]': 'computedClass()' },
})
class ProgressGroupItemValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(progressGroupItemValueClassName, this.userClass()),
  )
}

export {
  ProgressGroup,
  ProgressGroupIndicator,
  ProgressGroupItem,
  ProgressGroupItemLabel,
  ProgressGroupItemValue,
  ProgressGroupLabel,
  ProgressGroupTrack,
  ProgressGroupValue,
}
