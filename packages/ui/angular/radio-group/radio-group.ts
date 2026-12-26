import { Component, Directive, computed, input } from '@angular/core'
import {
  RadioIndicator as RadioIndicatorPrimitive,
  RadioRoot as RadioRootPrimitive,
} from '@hamur/ui-angular/radio'
import { RadioGroup as RadioGroupPrimitive } from '@hamur/ui-angular/radio-group'
import {
  radioGroupClassName,
  radioGroupIndicatorClassName,
  radioGroupIndicatorDotClassName,
  radioGroupItemClassName,
} from '../../styles/radio-group.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<div uiRadioGroup defaultValue="comfortable">` around `uiRadioGroupItem`s. */
@Directive({
  selector: '[uiRadioGroup]',
  hostDirectives: [
    {
      directive: RadioGroupPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'id',
        'inputRef',
        'className',
        'styleFn',
        'valueChangeAction',
        'onActionError',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'radio-group', '[class]': 'computedClass()' },
})
class RadioGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(radioGroupClassName, this.userClass()))
}

/** `<span uiRadioGroupItem value="default">`: the Base UI radio with its indicator and dot. */
@Component({
  selector: '[uiRadioGroupItem]',
  imports: [RadioIndicatorPrimitive],
  hostDirectives: [
    {
      directive: RadioRootPrimitive,
      inputs: [
        'value',
        'disabled',
        'readOnly',
        'required',
        'nativeButton',
        'id',
        'inputRef',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'radio-group-item', '[class]': 'computedClass()' },
  template: `
    <span hamurRadioIndicator data-slot="radio-group-indicator" [class]="indicatorClassName">
      <span [class]="dotClassName"></span>
    </span>
  `,
})
class RadioGroupItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = radioGroupIndicatorClassName
  protected readonly dotClassName = radioGroupIndicatorDotClassName
  protected readonly computedClass = computed(() => cn(radioGroupItemClassName, this.userClass()))
}

export { RadioGroup, RadioGroupItem }
