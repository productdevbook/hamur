import { buttonVariants } from '../button/button.ts'
import { Component, Directive, computed, input } from '@angular/core'
import {
  PopoverClose as PopoverClosePrimitive,
  PopoverDescription as PopoverDescriptionPrimitive,
  PopoverPopup as PopoverPopupPrimitive,
  PopoverPositioner as PopoverPositionerPrimitive,
  PopoverRoot as PopoverRootPrimitive,
  PopoverTitle as PopoverTitlePrimitive,
  PopoverTrigger as PopoverTriggerPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/popover'
import {
  popoverContentClassName,
  popoverScrollClassName,
  popoverContentPositionerClassName,
  popoverDescriptionClassName,
  popoverHeaderClassName,
  popoverTitleClassName,
} from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'

type PositionerProps = {
  [
    K in
      | 'anchor'
      | 'positionMethod'
      | 'collisionBoundary'
      | 'collisionPadding'
      | 'sticky'
      | 'arrowPadding'
      | 'disableAnchorTracking'
      | 'collisionAvoidance'
  ]?: ReturnType<PopoverPositionerPrimitive[K]>
}

type ClassValue = Parameters<typeof cn>[number]

/** On an `ng-container`, as `Popover.Root` has no element: `<ng-container uiPopover>`. */
@Directive({
  selector: '[uiPopover]',
  hostDirectives: [
    {
      directive: PopoverRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'modal',
        'actionsRef',
        'handle',
        'triggerId',
        'defaultTriggerId',
        'announce',
      ],
      outputs: ['openChange', 'openChangeComplete'],
    },
  ],
})
class Popover {}

@Directive({
  selector: '[uiPopoverTrigger]',
  hostDirectives: [
    {
      directive: PopoverTriggerPrimitive,
      inputs: [
        'disabled',
        'nativeButton',
        'id',
        'payload',
        'handle',
        'openOnHover',
        'delay',
        'closeDelay',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'popover-trigger' },
})
class PopoverTrigger {}

/**
 * `<div uiPopoverContent side="left">` inside `<ng-template hamurPopoverPortal>` (the Base UI
 * portal, which React's `PopoverContent` renders itself): the host is the Base UI positioner, with
 * React's `side`, `sideOffset`, `align` and `alignOffset` as its defaults (`provideDefaultInputs`;
 * a bound input wins), and the template renders the popup (`data-slot="popover-content"`, where
 * `class`, `initialFocus` and `finalFocus` go) around the content.
 */
@Component({
  selector: '[uiPopoverContent]',
  imports: [PopoverPopupPrimitive],
  hostDirectives: [
    {
      directive: PopoverPositionerPrimitive,
      inputs: ['side', 'sideOffset', 'align', 'alignOffset'],
    },
  ],
  providers: [
    provideDefaultInputs(PopoverPositionerPrimitive, {
      positionerProps: () => PopoverContent,
      align: 'center',
      alignOffset: 0,
      side: 'bottom',
      sideOffset: 4,
    }),
  ],
  host: { '[class]': 'positionerClassName' },
  template: `
    <div
      hamurPopoverPopup
      data-slot="popover-content"
      [initialFocus]="initialFocus()"
      [finalFocus]="finalFocus()"
      [class]="computedClass()"
    >
      <ng-content />
    </div>
  `,
})
class PopoverContent {
  readonly positionerProps = input<PositionerProps>()
  /** The Base UI popup's `initialFocus` and `finalFocus`. */
  readonly initialFocus = input<unknown>(undefined)
  readonly finalFocus = input<unknown>(undefined)
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly positionerClassName = popoverContentPositionerClassName
  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, popoverScrollClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPopoverHeader]',
  host: { 'data-slot': 'popover-header', '[class]': 'computedClass()' },
})
class PopoverHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(popoverHeaderClassName, this.userClass()))
}

@Directive({
  selector: '[uiPopoverTitle]',
  hostDirectives: [{ directive: PopoverTitlePrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'popover-title', '[class]': 'computedClass()' },
})
class PopoverTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(popoverTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiPopoverDescription]',
  hostDirectives: [
    { directive: PopoverDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'popover-description', '[class]': 'computedClass()' },
})
class PopoverDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverDescriptionClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPopoverClose]',
  hostDirectives: [
    {
      directive: PopoverClosePrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'popover-close', '[class]': 'computedClass()' },
})
class PopoverClose {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(buttonVariants(), this.userClass()))
}

export {
  PopoverClose,
  Popover,
  PopoverContent,
  PopoverDescription,
  PopoverHeader,
  PopoverTitle,
  PopoverTrigger,
}
