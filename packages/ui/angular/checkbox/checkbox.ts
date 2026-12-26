import { Component, computed, input } from '@angular/core'
import {
  CheckboxIndicator as CheckboxIndicatorPrimitive,
  CheckboxRoot as CheckboxRootPrimitive,
} from '@hamur/ui-angular/checkbox'
import {
  checkboxCheckClassName,
  checkboxClassName,
  checkboxDashClassName,
  checkboxIndicatorClassName,
} from '../../styles/checkbox.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<span uiCheckbox aria-label="Accept">`: the Base UI checkbox, with its indicator and lucide's
 * check from the template. The hidden input is inserted after it by `@hamur/ui-angular`.
 */
@Component({
  selector: '[uiCheckbox]',
  imports: [CheckboxIndicatorPrimitive],
  hostDirectives: [
    {
      directive: CheckboxRootPrimitive,
      inputs: [
        'checked',
        'defaultChecked',
        'disabled',
        'readOnly',
        'required',
        'indeterminate',
        'parent',
        'nativeButton',
        'id',
        'name',
        'form',
        'value',
        'uncheckedValue',
        'inputRef',
        'className',
        'styleFn',
        'checkedChangeAction',
        'onActionError',
      ],
      outputs: ['checkedChange'],
    },
  ],
  host: { 'data-slot': 'checkbox', '[class]': 'computedClass()' },
  template: `
    <span hamurCheckboxIndicator data-slot="checkbox-indicator" [class]="indicatorClassName">
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
      >
        <path [class]="checkClassName" d="M20 6 9 17l-5-5" />
        <path [class]="dashClassName" d="M5 12h14" />
      </svg>
    </span>
  `,
})
class Checkbox {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = checkboxIndicatorClassName
  protected readonly checkClassName = checkboxCheckClassName
  protected readonly dashClassName = checkboxDashClassName
  protected readonly computedClass = computed(() => cn(checkboxClassName, this.userClass()))
}

export { Checkbox }
