import { Component, Directive, computed, input } from '@angular/core'
import {
  PromptInputInput as PromptInputInputPrimitive,
  PromptInputRoot as PromptInputRootPrimitive,
  PromptInputSubmit as PromptInputSubmitPrimitive,
} from '@hamur/ui-angular/prompt-input'
import type { VariantProps } from 'class-variance-authority'
import {
  promptInputClassName,
  promptInputInputClassName,
  promptInputSendIconClassName,
  promptInputStopIconClassName,
  promptInputSubmitClassName,
} from '../../styles/prompt-input.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part, over `@hamur/ui-angular/prompt-input` with every input and
// output passed through.

/** `<form uiPromptInput>`: the Base UI root, a `<form>`. */
@Directive({
  selector: '[uiPromptInput]',
  hostDirectives: [
    {
      directive: PromptInputRootPrimitive,
      inputs: [
        'status',
        'submitAction',
        'onActionError',
        'submitMode',
        'stopOnEscape',
        'history',
        'disabled',
        'labels',
        'actionsRef',
        'onSubmit',
        'onStop',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'prompt-input', '[class]': 'computedClass()' },
})
class PromptInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(promptInputClassName, this.userClass()))
}

@Directive({
  selector: 'textarea[uiPromptInputInput]',
  hostDirectives: [
    {
      directive: PromptInputInputPrimitive,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'disabled',
        'name',
        'minRows',
        'maxRows',
        'autoFocus',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'heightChange'],
    },
  ],
  host: { 'data-slot': 'prompt-input-input', '[class]': 'computedClass()' },
})
class PromptInputInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(promptInputInputClassName, this.userClass()))
}

/** `<button uiPromptInputSubmit>`: the send and stop icons unless it has content. */
@Component({
  selector: '[uiPromptInputSubmit]',
  hostDirectives: [
    {
      directive: PromptInputSubmitPrimitive,
      inputs: ['disabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'prompt-input-submit', '[class]': 'computedClass()' },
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
        [attr.class]="sendIconClassName"
      >
        <path d="m5 12 7-7 7 7" />
        <path d="M12 19V5" /></svg
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="stopIconClassName"
      >
        <rect width="14" height="14" x="5" y="5" rx="2" />
      </svg>
    </ng-content>
  `,
})
class PromptInputSubmit {
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('icon')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly sendIconClassName = promptInputSendIconClassName
  protected readonly stopIconClassName = promptInputStopIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      promptInputSubmitClassName,
      this.userClass(),
    ),
  )
}

export { PromptInput, PromptInputInput, PromptInputSubmit }
