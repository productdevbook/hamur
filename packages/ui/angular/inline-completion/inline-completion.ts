import { Directive, computed, inject, input } from '@angular/core'
import type { VariantProps } from 'class-variance-authority'
import {
  InlineCompletionRoot as InlineCompletionRootPrimitive,
  InlineCompletionInput as InlineCompletionInputPrimitive,
  InlineCompletionGhost as InlineCompletionGhostPrimitive,
  InlineCompletionAccept as InlineCompletionAcceptPrimitive,
} from '@hamur/ui-angular/inline-completion'
import {
  inlineCompletionAcceptClassName,
  inlineCompletionClassName,
  inlineCompletionGhostClassName,
  inlineCompletionInputClassName,
} from '../../styles/inline-completion.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiInlineCompletion]',
  hostDirectives: [
    {
      directive: InlineCompletionRootPrimitive,
      inputs: [
        'suggestion',
        'defaultSuggestion',
        'suggestionAction',
        'delay',
        'minLength',
        'announceDelay',
        'disabled',
        'labels',
        'actionsRef',
        'onAccept',
        'onDismiss',
        'className',
        'styleFn',
      ],
      outputs: ['suggestionChange'],
    },
  ],
  host: { 'data-slot': 'inline-completion', '[class]': 'computedClass()' },
})
class InlineCompletion {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(inlineCompletionClassName, this.userClass()))
}

@Directive({
  selector: '[uiInlineCompletionInput]',
  exportAs: 'uiInlineCompletionInput',
  hostDirectives: [
    {
      directive: InlineCompletionInputPrimitive,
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
  host: { 'data-slot': 'inline-completion-input', '[class]': 'computedClass()' },
})
class InlineCompletionInput {
  readonly updateHeight = inject(InlineCompletionInputPrimitive).updateHeight
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(inlineCompletionInputClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiInlineCompletionGhost]',
  hostDirectives: [{ directive: InlineCompletionGhostPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'inline-completion-ghost', '[class]': 'computedClass()' },
})
class InlineCompletionGhost {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(inlineCompletionGhostClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiInlineCompletionAccept]',
  hostDirectives: [
    { directive: InlineCompletionAcceptPrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'inline-completion-accept', '[class]': 'computedClass()' },
})
class InlineCompletionAccept {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      inlineCompletionAcceptClassName,
      this.userClass(),
    ),
  )
}

export { InlineCompletion, InlineCompletionAccept, InlineCompletionGhost, InlineCompletionInput }
