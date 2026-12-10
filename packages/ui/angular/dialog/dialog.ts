import { Component, Directive, booleanAttribute, computed, input } from '@angular/core'
import {
  DialogBackdrop as DialogBackdropPrimitive,
  DialogClose as DialogClosePrimitive,
  DialogDescription as DialogDescriptionPrimitive,
  DialogPopup as DialogPopupPrimitive,
  DialogPortal as DialogPortalPrimitive,
  DialogRoot as DialogRootPrimitive,
  DialogTitle as DialogTitlePrimitive,
  DialogTrigger as DialogTriggerPrimitive,
} from '@hamur/ui-angular/dialog'
import {
  dialogCloseLabelClassName,
  dialogContentClassName,
  dialogContentCloseClassName,
  dialogDescriptionClassName,
  dialogFooterClassName,
  dialogHeaderClassName,
  dialogOverlayClassName,
  dialogTitleClassName,
} from '../../styles/dialog.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]

/** On an `ng-container`, as `Dialog.Root` has no element: `<ng-container uiDialog>`. */
@Directive({
  selector: '[uiDialog]',
  hostDirectives: [
    {
      directive: DialogRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'modal',
        'disablePointerDismissal',
        'actionsRef',
        'handle',
        'triggerId',
        'defaultTriggerId',
      ],
      outputs: ['openChange', 'openChangeComplete'],
    },
  ],
})
class Dialog {}

@Directive({
  selector: '[uiDialogTrigger]',
  hostDirectives: [
    {
      directive: DialogTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'payload', 'handle', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'dialog-trigger' },
})
class DialogTrigger {}

/** On an `ng-template`: `<ng-template uiDialogPortal>`. */
@Directive({
  selector: 'ng-template[uiDialogPortal]',
  hostDirectives: [
    {
      directive: DialogPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class DialogPortal {}

@Directive({
  selector: '[uiDialogClose]',
  hostDirectives: [
    {
      directive: DialogClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'dialog-close' },
})
class DialogClose {}

@Directive({
  selector: '[uiDialogOverlay]',
  hostDirectives: [
    {
      directive: DialogBackdropPrimitive,
      inputs: ['forceRender', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'dialog-overlay', '[class]': 'computedClass()' },
})
class DialogOverlay {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(dialogOverlayClassName, this.userClass()))
}

@Component({
  selector: '[uiDialogContent]',
  imports: [Button, DialogClosePrimitive],
  hostDirectives: [
    {
      directive: DialogPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'dialog-content', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    @if (showCloseButton()) {
      <button
        hamurDialogClose
        uiButton
        data-slot="dialog-close"
        [variant]="'ghost'"
        [size]="'icon-sm'"
        [class]="closeClassName"
      >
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
        <span [class]="closeLabelClassName">Close</span>
      </button>
    }
  `,
})
class DialogContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly showCloseButton = input(true, { transform: booleanAttribute })

  protected readonly computedClass = computed(() => cn(dialogContentClassName, this.userClass()))
  protected readonly closeClassName = dialogContentCloseClassName
  protected readonly closeLabelClassName = dialogCloseLabelClassName
}

@Directive({
  selector: '[uiDialogHeader]',
  host: { 'data-slot': 'dialog-header', '[class]': 'computedClass()' },
})
class DialogHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(dialogHeaderClassName, this.userClass()))
}

@Component({
  selector: '[uiDialogFooter]',
  imports: [Button, DialogClosePrimitive],
  host: { 'data-slot': 'dialog-footer', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    @if (showCloseButton()) {
      <button hamurDialogClose uiButton [variant]="'outline'">Close</button>
    }
  `,
})
class DialogFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  readonly showCloseButton = input(false, { transform: booleanAttribute })

  protected readonly computedClass = computed(() => cn(dialogFooterClassName, this.userClass()))
}

@Directive({
  selector: '[uiDialogTitle]',
  hostDirectives: [
    {
      directive: DialogTitlePrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'dialog-title', '[class]': 'computedClass()' },
})
class DialogTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(dialogTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiDialogDescription]',
  hostDirectives: [
    {
      directive: DialogDescriptionPrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'dialog-description', '[class]': 'computedClass()' },
})
class DialogDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(dialogDescriptionClassName, this.userClass()),
  )
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
}
