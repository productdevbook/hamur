import { Component, Directive, booleanAttribute, computed, input } from '@angular/core'
import {
  DialogBackdrop as SheetBackdropPrimitive,
  DialogClose as SheetClosePrimitive,
  DialogDescription as SheetDescriptionPrimitive,
  DialogPopup as SheetPopupPrimitive,
  DialogRoot as SheetRootPrimitive,
  DialogTitle as SheetTitlePrimitive,
  DialogTrigger as SheetTriggerPrimitive,
} from '@hamur/ui-angular/dialog'
import {
  sheetCloseLabelClassName,
  sheetContentClassName,
  sheetContentCloseClassName,
  sheetDescriptionClassName,
  sheetFooterClassName,
  sheetHeaderClassName,
  sheetOverlayClassName,
  sheetTitleClassName,
} from '../../styles/sheet.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]

/** On an `ng-container`, as `Dialog.Root` has no element: `<ng-container uiSheet>`. */
@Directive({
  selector: '[uiSheet]',
  hostDirectives: [
    {
      directive: SheetRootPrimitive,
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
class Sheet {}

@Directive({
  selector: '[uiSheetTrigger]',
  hostDirectives: [
    {
      directive: SheetTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'payload', 'handle', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'sheet-trigger' },
})
class SheetTrigger {}

@Directive({
  selector: '[uiSheetClose]',
  hostDirectives: [
    {
      directive: SheetClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'sheet-close' },
})
class SheetClose {}

/**
 * `<div uiSheetContent side="left">` inside `<ng-template hamurDialogPortal>` (the Base UI portal,
 * which React's `SheetContent` renders itself). React's item exports no overlay, so the template
 * renders it: the overlay, then the popup (`data-slot="sheet-content"`, where `side` and `class`
 * go) with the content and the corner close Button. The host only holds them (`display:
 * contents`).
 */
@Component({
  selector: '[uiSheetContent]',
  imports: [Button, SheetBackdropPrimitive, SheetClosePrimitive, SheetPopupPrimitive],
  host: { style: 'display: contents' },
  template: `
    <div hamurDialogBackdrop data-slot="sheet-overlay" [class]="overlayClassName"></div>
    <div
      hamurDialogPopup
      data-slot="sheet-content"
      [attr.data-side]="side()"
      [initialFocus]="initialFocus()"
      [finalFocus]="finalFocus()"
      [class]="computedClass()"
    >
      <ng-content />
      @if (showCloseButton()) {
        <button
          hamurDialogClose
          uiButton
          data-slot="sheet-close"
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
    </div>
  `,
})
class SheetContent {
  readonly side = input<'top' | 'right' | 'bottom' | 'left'>('right')
  readonly showCloseButton = input(true, { transform: booleanAttribute })
  /** The Base UI popup's `initialFocus` and `finalFocus`. */
  readonly initialFocus = input<unknown>(undefined)
  readonly finalFocus = input<unknown>(undefined)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly overlayClassName = sheetOverlayClassName
  protected readonly closeClassName = sheetContentCloseClassName
  protected readonly closeLabelClassName = sheetCloseLabelClassName
  protected readonly computedClass = computed(() => cn(sheetContentClassName, this.userClass()))
}

@Directive({
  selector: '[uiSheetHeader]',
  host: { 'data-slot': 'sheet-header', '[class]': 'computedClass()' },
})
class SheetHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sheetHeaderClassName, this.userClass()))
}

@Directive({
  selector: '[uiSheetFooter]',
  host: { 'data-slot': 'sheet-footer', '[class]': 'computedClass()' },
})
class SheetFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sheetFooterClassName, this.userClass()))
}

@Directive({
  selector: '[uiSheetTitle]',
  hostDirectives: [{ directive: SheetTitlePrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'sheet-title', '[class]': 'computedClass()' },
})
class SheetTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sheetTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiSheetDescription]',
  hostDirectives: [
    { directive: SheetDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'sheet-description', '[class]': 'computedClass()' },
})
class SheetDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sheetDescriptionClassName, this.userClass()))
}

export {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
}
