import { Component, Directive, computed, input } from '@angular/core'
import {
  FloatingPanelBody as FloatingPanelBodyPrimitive,
  FloatingPanelClose as FloatingPanelClosePrimitive,
  FloatingPanelDescription as FloatingPanelDescriptionPrimitive,
  FloatingPanelDragHandle as FloatingPanelDragHandlePrimitive,
  FloatingPanelMaximize as FloatingPanelMaximizePrimitive,
  FloatingPanelMinimize as FloatingPanelMinimizePrimitive,
  FloatingPanelPopup as FloatingPanelPopupPrimitive,
  FloatingPanelPortal as FloatingPanelPortalPrimitive,
  FloatingPanelResizeHandle as FloatingPanelResizeHandlePrimitive,
  FloatingPanelRoot as FloatingPanelRootPrimitive,
  FloatingPanelTitle as FloatingPanelTitlePrimitive,
  FloatingPanelTrigger as FloatingPanelTriggerPrimitive,
} from '@hamur/ui-angular/floating-panel'
import type { VariantProps } from 'class-variance-authority'
import {
  floatingPanelBodyClassName,
  floatingPanelButtonClassName,
  floatingPanelCloseLabelClassName,
  floatingPanelDescriptionClassName,
  floatingPanelDragHandleClassName,
  floatingPanelMaximizeClassName,
  floatingPanelMaximizeIconClassName,
  floatingPanelPopupClassName,
  floatingPanelResizeHandleClassName,
  floatingPanelResizeHandleGripClassName,
  floatingPanelRestoreIconClassName,
  floatingPanelTitleClassName,
} from '../../styles/floating-panel.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/floating-panel.md, decision 60), over
// `@hamur/ui-angular/floating-panel` with every input and output passed through. Maximize,
// Minimize and Close take the `buttonVariants` the button item exports.

/** On an `ng-container`, as `FloatingPanel.Root` has no element: `<ng-container uiFloatingPanel>`. */
@Directive({
  selector: '[uiFloatingPanel]',
  hostDirectives: [
    {
      directive: FloatingPanelRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'actionsRef',
        'handle',
        'triggerId',
        'defaultTriggerId',
        'position',
        'defaultPosition',
        'size',
        'defaultSize',
        'stage',
        'defaultStage',
        'minSize',
        'maxSize',
        'boundary',
        'draggable',
        'resizable',
        'step',
        'largeStep',
        'labels',
      ],
      outputs: [
        'openChange',
        'openChangeComplete',
        'positionChange',
        'positionCommitted',
        'sizeChange',
        'sizeCommitted',
        'stageChange',
      ],
    },
  ],
})
class FloatingPanel {}

@Directive({
  selector: '[uiFloatingPanelTrigger]',
  hostDirectives: [
    {
      directive: FloatingPanelTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'payload', 'handle', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'floating-panel-trigger' },
})
class FloatingPanelTrigger {}

/** `<ng-template uiFloatingPanelPortal>` around the Popup. */
@Directive({
  selector: 'ng-template[uiFloatingPanelPortal]',
  hostDirectives: [
    {
      directive: FloatingPanelPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class FloatingPanelPortal {}

@Directive({
  selector: '[uiFloatingPanelPopup]',
  hostDirectives: [
    {
      directive: FloatingPanelPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'floating-panel-popup', '[class]': 'computedClass()' },
})
class FloatingPanelPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(floatingPanelPopupClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiFloatingPanelDragHandle]',
  hostDirectives: [
    { directive: FloatingPanelDragHandlePrimitive, inputs: ['className', 'styleFn'] },
  ],
  host: { 'data-slot': 'floating-panel-drag-handle', '[class]': 'computedClass()' },
})
class FloatingPanelDragHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(floatingPanelDragHandleClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiFloatingPanelTitle]',
  hostDirectives: [
    { directive: FloatingPanelTitlePrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'floating-panel-title', '[class]': 'computedClass()' },
})
class FloatingPanelTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(floatingPanelTitleClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiFloatingPanelDescription]',
  hostDirectives: [
    { directive: FloatingPanelDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'floating-panel-description', '[class]': 'computedClass()' },
})
class FloatingPanelDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(floatingPanelDescriptionClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiFloatingPanelBody]',
  hostDirectives: [{ directive: FloatingPanelBodyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'floating-panel-body', '[class]': 'computedClass()' },
})
class FloatingPanelBody {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(floatingPanelBodyClassName, this.userClass()),
  )
}

/** `<button uiFloatingPanelMinimize>`: lucide's Minus unless it has content of its own. */
@Component({
  selector: '[uiFloatingPanelMinimize]',
  hostDirectives: [
    {
      directive: FloatingPanelMinimizePrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'floating-panel-minimize', '[class]': 'computedClass()' },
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
        <path d="M5 12h14" />
      </svg>
    </ng-content>
  `,
})
class FloatingPanelMinimize {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      floatingPanelButtonClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiFloatingPanelMaximize>`: lucide's Square, and Copy while pressed, unless it has content of its own. */
@Component({
  selector: '[uiFloatingPanelMaximize]',
  hostDirectives: [
    {
      directive: FloatingPanelMaximizePrimitive,
      inputs: ['nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'floating-panel-maximize', '[class]': 'computedClass()' },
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
        [attr.class]="maximizeIconClassName"
      >
        <rect width="18" height="18" x="3" y="3" rx="2" />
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
        [attr.class]="restoreIconClassName"
      >
        <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
        <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
      </svg>
    </ng-content>
  `,
})
class FloatingPanelMaximize {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly maximizeIconClassName = floatingPanelMaximizeIconClassName
  protected readonly restoreIconClassName = floatingPanelRestoreIconClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      floatingPanelButtonClassName,
      floatingPanelMaximizeClassName,
      this.userClass(),
    ),
  )
}

/** `<button uiFloatingPanelClose>`: lucide's X and a visually hidden "Close", unless it has content of its own. */
@Component({
  selector: '[uiFloatingPanelClose]',
  hostDirectives: [
    {
      directive: FloatingPanelClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'floating-panel-close', '[class]': 'computedClass()' },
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
      <span [class]="closeLabelClassName">Close</span>
    </ng-content>
  `,
})
class FloatingPanelClose {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly closeLabelClassName = floatingPanelCloseLabelClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      floatingPanelButtonClassName,
      this.userClass(),
    ),
  )
}

/** `<div uiFloatingPanelResizeHandle position="bottom-right">`: a grip in the bottom-right corner. */
@Component({
  selector: '[uiFloatingPanelResizeHandle]',
  hostDirectives: [
    {
      directive: FloatingPanelResizeHandlePrimitive,
      inputs: ['position', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'floating-panel-resize-handle', '[class]': 'computedClass()' },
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
        [attr.class]="gripClassName"
      >
        <path d="M21 13 13 21" />
        <path d="M21 19 19 21" />
      </svg>
    </ng-content>
  `,
})
class FloatingPanelResizeHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly gripClassName = floatingPanelResizeHandleGripClassName
  protected readonly computedClass = computed(() =>
    cn(floatingPanelResizeHandleClassName, this.userClass()),
  )
}

export {
  FloatingPanel,
  FloatingPanelBody,
  FloatingPanelClose,
  FloatingPanelDescription,
  FloatingPanelDragHandle,
  FloatingPanelMaximize,
  FloatingPanelMinimize,
  FloatingPanelPopup,
  FloatingPanelPortal,
  FloatingPanelResizeHandle,
  FloatingPanelTitle,
  FloatingPanelTrigger,
}
