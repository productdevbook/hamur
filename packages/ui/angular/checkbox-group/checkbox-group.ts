import { Directive, computed, input } from '@angular/core'
import { CheckboxGroup as CheckboxGroupPrimitive } from '@hamur/ui-angular/checkbox-group'
import { checkboxGroupClassName } from '../../styles/checkbox-group.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<div uiCheckboxGroup [defaultValue]="['apple']">` around `uiCheckbox`es. */
@Directive({
  selector: '[uiCheckboxGroup]',
  hostDirectives: [
    {
      directive: CheckboxGroupPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'allValues',
        'disabled',
        'id',
        'className',
        'styleFn',
        'valueChangeAction',
        'onActionError',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'checkbox-group', '[class]': 'computedClass()' },
})
class CheckboxGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(checkboxGroupClassName, this.userClass()))
}

export { CheckboxGroup }
