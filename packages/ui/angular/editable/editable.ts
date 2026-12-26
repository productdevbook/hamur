import { Component, Directive, computed, input } from '@angular/core'
import {
  EditableCancelTrigger as EditableCancelTriggerPrimitive,
  EditableEditTrigger as EditableEditTriggerPrimitive,
  EditableInput as EditableInputPrimitive,
  EditablePreview as EditablePreviewPrimitive,
  EditableRoot as EditableRootPrimitive,
  EditableSubmitTrigger as EditableSubmitTriggerPrimitive,
} from '@hamur/ui-angular/editable'
import type { VariantProps } from 'class-variance-authority'
import {
  editableClassName,
  editableInputClassName,
  editablePreviewClassName,
  editableTriggerClassName,
} from '../../styles/editable.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/editable.md, decision 50), over
// `@hamur/ui-angular/editable` with every input and output passed through. The triggers take
// the `buttonVariants` the button item exports.

/** `<div uiEditable [value]="name" (valueChange)="name = $event.value">` around the parts. */
@Directive({
  selector: '[uiEditable]',
  hostDirectives: [
    {
      directive: EditableRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'inputValue',
        'editing',
        'defaultEditing',
        'activationMode',
        'submitMode',
        'selectOnFocus',
        'placeholder',
        'autoResize',
        'finalFocus',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'actionsRef',
        'labels',
        'className',
        'styleFn',
        'valueChangeAction',
        'onActionError',
      ],
      outputs: ['valueChange', 'inputValueChange', 'editingChange'],
    },
  ],
  host: { 'data-slot': 'editable', '[class]': 'computedClass()' },
})
class Editable {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(editableClassName, this.userClass()))
}

/** `<span uiEditablePreview>`, the value (or the placeholder) while not editing. */
@Directive({
  selector: '[uiEditablePreview]',
  hostDirectives: [
    { directive: EditablePreviewPrimitive, inputs: ['id', 'nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'editable-preview', '[class]': 'computedClass()' },
})
class EditablePreview {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(editablePreviewClassName, this.userClass()))
}

/** `<input uiEditableInput>` or `<textarea uiEditableInput>`, in the document only while editing. */
@Directive({
  selector: '[uiEditableInput]',
  hostDirectives: [{ directive: EditableInputPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'editable-input', '[class]': 'computedClass()' },
})
class EditableInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(editableInputClassName, this.userClass()))
}

/**
 * `<button uiEditableEditTrigger>`, while not editing: a ghost icon button with lucide's Pencil
 * unless it has content.
 */
@Component({
  selector: '[uiEditableEditTrigger]',
  hostDirectives: [
    {
      directive: EditableEditTriggerPrimitive,
      inputs: ['id', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'editable-edit-trigger', '[class]': 'computedClass()' },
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
          d="M21.174 6.812a1 1 0 0 0-3.986-3.987L3.842 16.174a2 2 0 0 0-.5.83l-1.321 4.352a.5.5 0 0 0 .623.622l4.353-1.32a2 2 0 0 0 .83-.497z"
        />
        <path d="m15 5 4 4" />
      </svg>
    </ng-content>
  `,
})
class EditableEditTrigger {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      editableTriggerClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<button uiEditableSubmitTrigger>`, while editing: a ghost icon button with lucide's Check
 * unless it has content.
 */
@Component({
  selector: '[uiEditableSubmitTrigger]',
  hostDirectives: [
    {
      directive: EditableSubmitTriggerPrimitive,
      inputs: ['id', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'editable-submit-trigger', '[class]': 'computedClass()' },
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
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </ng-content>
  `,
})
class EditableSubmitTrigger {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      editableTriggerClassName,
      this.userClass(),
    ),
  )
}

/**
 * `<button uiEditableCancelTrigger>`, while editing: a ghost icon button with lucide's X unless
 * it has content.
 */
@Component({
  selector: '[uiEditableCancelTrigger]',
  hostDirectives: [
    {
      directive: EditableCancelTriggerPrimitive,
      inputs: ['id', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'editable-cancel-trigger', '[class]': 'computedClass()' },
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
        <path d="M18 6 6 18" />
        <path d="m6 6 12 12" />
      </svg>
    </ng-content>
  `,
})
class EditableCancelTrigger {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      editableTriggerClassName,
      this.userClass(),
    ),
  )
}

export {
  Editable,
  EditableCancelTrigger,
  EditableEditTrigger,
  EditableInput,
  EditablePreview,
  EditableSubmitTrigger,
}
