import { Component, Directive, computed, input } from '@angular/core'
import {
  SignaturePadClear as SignaturePadClearPrimitive,
  SignaturePadControl as SignaturePadControlPrimitive,
  SignaturePadGuide as SignaturePadGuidePrimitive,
  SignaturePadRedo as SignaturePadRedoPrimitive,
  SignaturePadRoot as SignaturePadRootPrimitive,
  SignaturePadStrokes as SignaturePadStrokesPrimitive,
  SignaturePadUndo as SignaturePadUndoPrimitive,
} from '@hamur/ui-angular/signature-pad'
import type { VariantProps } from 'class-variance-authority'
import {
  signaturePadButtonClassName,
  signaturePadClassName,
  signaturePadControlClassName,
  signaturePadGuideClassName,
  signaturePadStrokesClassName,
} from '../../styles/signature-pad.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/signature-pad.md, decision 52), over
// `@hamur/ui-angular/signature-pad` with every input and output passed through. Clear, Undo and
// Redo take the `buttonVariants` the button item exports.

/** `<div uiSignaturePad [value]="strokes" (valueChange)="strokes = $event.value">` around the parts. */
@Directive({
  selector: '[uiSignaturePad]',
  hostDirectives: [
    {
      directive: SignaturePadRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'minStrokeWidth',
        'maxStrokeWidth',
        'format',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'actionsRef',
        'labels',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'signature-pad', '[class]': 'computedClass()' },
})
class SignaturePad {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(signaturePadClassName, this.userClass()))
}

/** `<div uiSignaturePadControl>`, the surface drawn on, around the Guide and the Strokes. */
@Directive({
  selector: '[uiSignaturePadControl]',
  hostDirectives: [{ directive: SignaturePadControlPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'signature-pad-control', '[class]': 'computedClass()' },
})
class SignaturePadControl {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(signaturePadControlClassName, this.userClass()),
  )
}

/** `<svg uiSignaturePadStrokes>` inside the Control, the ink in `currentColor`. */
@Directive({
  selector: '[uiSignaturePadStrokes]',
  hostDirectives: [{ directive: SignaturePadStrokesPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'signature-pad-strokes', '[class]': 'computedClass()' },
})
class SignaturePadStrokes {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(signaturePadStrokesClassName, this.userClass()),
  )
}

/** `<div uiSignaturePadGuide>` inside the Control, a dashed baseline. */
@Directive({
  selector: '[uiSignaturePadGuide]',
  hostDirectives: [{ directive: SignaturePadGuidePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'signature-pad-guide', '[class]': 'computedClass()' },
})
class SignaturePadGuide {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(signaturePadGuideClassName, this.userClass()),
  )
}

/**
 * `<button uiSignaturePadUndo>`: takes back the last stroke, Clear or Redo; a ghost icon button with
 * lucide's Undo 2 unless it has content.
 */
@Component({
  selector: '[uiSignaturePadUndo]',
  hostDirectives: [
    {
      directive: SignaturePadUndoPrimitive,
      inputs: ['id', 'nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'signature-pad-undo', '[class]': 'computedClass()' },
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
      >
        <path d="M9 14 4 9l5-5" />
        <path d="M4 9h10.5a5.5 5.5 0 0 1 5.5 5.5a5.5 5.5 0 0 1-5.5 5.5H11" />
      </svg>
    </ng-content>
  `,
})
class SignaturePadUndo {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      signaturePadButtonClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<button uiSignaturePadRedo>`: puts back the last undone step; a ghost icon button with
 * lucide's Redo 2 unless it has content.
 */
@Component({
  selector: '[uiSignaturePadRedo]',
  hostDirectives: [
    {
      directive: SignaturePadRedoPrimitive,
      inputs: ['id', 'nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'signature-pad-redo', '[class]': 'computedClass()' },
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
      >
        <path d="m15 14 5-5-5-5" />
        <path d="M20 9H9.5A5.5 5.5 0 0 0 4 14.5A5.5 5.5 0 0 0 9.5 20H13" />
      </svg>
    </ng-content>
  `,
})
class SignaturePadRedo {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      signaturePadButtonClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<button uiSignaturePadClear>`: clears the strokes, as one step Undo can take back; a ghost icon button with
 * lucide's Eraser unless it has content.
 */
@Component({
  selector: '[uiSignaturePadClear]',
  hostDirectives: [
    {
      directive: SignaturePadClearPrimitive,
      inputs: ['id', 'nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'signature-pad-clear', '[class]': 'computedClass()' },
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
      >
        <path
          d="M21 21H8a2 2 0 0 1-1.42-.587l-3.994-3.999a2 2 0 0 1 0-2.828l10-10a2 2 0 0 1 2.829 0l5.999 6a2 2 0 0 1 0 2.828L12.834 21"
        />
        <path d="m5.082 11.09 8.828 8.828" />
      </svg>
    </ng-content>
  `,
})
class SignaturePadClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      signaturePadButtonClassName,
      this.userClass(),
    ),
  )
}

export {
  SignaturePad,
  SignaturePadClear,
  SignaturePadControl,
  SignaturePadGuide,
  SignaturePadRedo,
  SignaturePadStrokes,
  SignaturePadUndo,
}
