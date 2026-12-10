import { Component, Directive, computed, input } from '@angular/core'
import {
  ClipboardIndicator as ClipboardIndicatorPrimitive,
  ClipboardInput as ClipboardInputPrimitive,
  ClipboardLabel as ClipboardLabelPrimitive,
  ClipboardRoot as ClipboardRootPrimitive,
  ClipboardTrigger as ClipboardTriggerPrimitive,
  ClipboardValue as ClipboardValuePrimitive,
} from '@hamur/ui-angular/clipboard'
import type { VariantProps } from 'class-variance-authority'
import {
  clipboardClassName,
  clipboardIndicatorClassName,
  clipboardIndicatorCopiedClassName,
  clipboardIndicatorCopyClassName,
  clipboardIndicatorFailedClassName,
  clipboardInputClassName,
  clipboardLabelClassName,
  clipboardTriggerClassName,
  clipboardValueClassName,
} from '../../styles/clipboard.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: Base UI's component ID as slug (docs/design/log/clipboard.md, decision 57), over
// `@hamur/ui-angular/clipboard` with every input and output passed through. The Trigger takes
// the `buttonVariants` the button item exports.

/**
 * `<div uiClipboard [value]="link" (statusChange)="status = $event.value">` around a label, the
 * input and the trigger; the status region is appended inside it.
 */
@Directive({
  selector: '[uiClipboard]',
  hostDirectives: [
    {
      directive: ClipboardRootPrimitive,
      inputs: ['value', 'timeout', 'disabled', 'labels', 'className', 'styleFn'],
      outputs: ['statusChange'],
    },
  ],
  host: { 'data-slot': 'clipboard', '[class]': 'computedClass()' },
})
class Clipboard {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(clipboardClassName, this.userClass()))
}

/** `<label uiClipboardLabel>`, for the input and in the trigger's name. */
@Directive({
  selector: '[uiClipboardLabel]',
  hostDirectives: [{ directive: ClipboardLabelPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'clipboard-label', '[class]': 'computedClass()' },
})
class ClipboardLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(clipboardLabelClassName, this.userClass()))
}

/** `<input uiClipboardInput>`: the value, read-only. */
@Directive({
  selector: '[uiClipboardInput]',
  hostDirectives: [{ directive: ClipboardInputPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'clipboard-input', '[class]': 'computedClass()' },
})
class ClipboardInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(clipboardInputClassName, this.userClass()))
}

/** `<span uiClipboardValue>`: the value as text, unless it has content of its own. */
@Directive({
  selector: '[uiClipboardValue]',
  hostDirectives: [{ directive: ClipboardValuePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'clipboard-value', '[class]': 'computedClass()' },
})
class ClipboardValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(clipboardValueClassName, this.userClass()))
}

/** `<button uiClipboardTrigger>` around a `uiClipboardIndicator`; an outline icon button. */
@Directive({
  selector: '[uiClipboardTrigger]',
  hostDirectives: [
    {
      directive: ClipboardTriggerPrimitive,
      inputs: ['id', 'nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'clipboard-trigger', '[class]': 'computedClass()' },
})
class ClipboardTrigger {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      clipboardTriggerClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<span uiClipboardIndicator>`: lucide's Copy, Check while copied and X while failed, picked with
 * CSS on its data attributes, unless it has content.
 */
@Component({
  selector: '[uiClipboardIndicator]',
  hostDirectives: [{ directive: ClipboardIndicatorPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'clipboard-indicator', '[class]': 'computedClass()' },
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
        [attr.class]="copyClassName"
      >
        <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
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
        [attr.class]="copiedClassName"
      >
        <path d="M20 6 9 17l-5-5" />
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
        [attr.class]="failedClassName"
      >
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </ng-content>
  `,
})
class ClipboardIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly copyClassName = clipboardIndicatorCopyClassName
  protected readonly copiedClassName = clipboardIndicatorCopiedClassName
  protected readonly failedClassName = clipboardIndicatorFailedClassName
  protected readonly computedClass = computed(() =>
    cn(clipboardIndicatorClassName, this.userClass()),
  )
}

export {
  Clipboard,
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardTrigger,
  ClipboardValue,
}
