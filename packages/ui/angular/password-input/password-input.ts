import { Component, Directive, computed, input } from '@angular/core'
import {
  PasswordInputIndicator as PasswordInputIndicatorPrimitive,
  PasswordInputInput as PasswordInputInputPrimitive,
  PasswordInputRoot as PasswordInputRootPrimitive,
  PasswordInputToggle as PasswordInputTogglePrimitive,
} from '@hamur/ui-angular/password-input'
import type { VariantProps } from 'class-variance-authority'
import {
  passwordInputClassName,
  passwordInputIndicatorClassName,
  passwordInputIndicatorEyeClassName,
  passwordInputIndicatorEyeOffClassName,
  passwordInputInputClassName,
  passwordInputToggleClassName,
} from '../../styles/password-input.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiPasswordInput]',
  hostDirectives: [
    {
      directive: PasswordInputRootPrimitive,
      inputs: ['visible', 'defaultVisible', 'disabled', 'labels', 'className', 'styleFn'],
      outputs: ['visibleChange'],
    },
  ],
  host: { 'data-slot': 'password-input', '[class]': 'computedClass()' },
})
class PasswordInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(passwordInputClassName, this.userClass()))
}

@Directive({
  selector: '[uiPasswordInputInput]',
  hostDirectives: [
    {
      directive: PasswordInputInputPrimitive,
      inputs: ['value', 'defaultValue', 'id', 'name', 'autoFocus', 'className', 'styleFn'],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'password-input-input', '[class]': 'computedClass()' },
})
class PasswordInputInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(passwordInputInputClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiPasswordInputIndicator]',
  hostDirectives: [
    { directive: PasswordInputIndicatorPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'password-input-indicator', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="eyeClassName"
      >
        <path
          d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"
        />
        <circle cx="12" cy="12" r="3" />
      </svg>
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="eyeOffClassName"
      >
        <path
          d="M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49"
        />
        <path d="M14.084 14.158a3 3 0 0 1-4.242-4.242" />
        <path
          d="M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143"
        />
        <path d="m2 2 20 20" />
      </svg>
    </ng-content>
  `,
})
class PasswordInputIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly eyeClassName = passwordInputIndicatorEyeClassName
  protected readonly eyeOffClassName = passwordInputIndicatorEyeOffClassName
  protected readonly computedClass = computed(() =>
    cn(passwordInputIndicatorClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiPasswordInputToggle]',
  imports: [PasswordInputIndicator],
  hostDirectives: [
    {
      directive: PasswordInputTogglePrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'password-input-toggle', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <span uiPasswordInputIndicator></span>
    </ng-content>
  `,
})
class PasswordInputToggle {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      passwordInputToggleClassName,
      this.userClass(),
    ),
  )
}

export { PasswordInput, PasswordInputIndicator, PasswordInputInput, PasswordInputToggle }
