import { Directive, computed, input } from '@angular/core'
import {
  PopconfirmArrow as PopconfirmArrowPrimitive,
  PopconfirmCancel as PopconfirmCancelPrimitive,
  PopconfirmConfirm as PopconfirmConfirmPrimitive,
  PopconfirmDescription as PopconfirmDescriptionPrimitive,
  PopconfirmPopup as PopconfirmPopupPrimitive,
  PopconfirmPortal as PopconfirmPortalPrimitive,
  PopconfirmPositioner as PopconfirmPositionerPrimitive,
  PopconfirmRoot as PopconfirmRootPrimitive,
  PopconfirmTitle as PopconfirmTitlePrimitive,
  PopconfirmTrigger as PopconfirmTriggerPrimitive,
} from '@hamur/ui-angular/popconfirm'
import { provideDefaultInputs } from '@hamur/ui-angular/popover'
import type { VariantProps } from 'class-variance-authority'
import {
  popconfirmArrowClassName,
  popconfirmCancelClassName,
  popconfirmConfirmClassName,
  popconfirmDescriptionClassName,
  popconfirmFooterClassName,
  popconfirmHeaderClassName,
  popconfirmPopupClassName,
  popconfirmTitleClassName,
} from '../../styles/popconfirm.ts'
import { popoverContentClassName, popoverContentPositionerClassName } from '../../styles/popover.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

/** On an `ng-container`, as `Popconfirm.Root` has no element: `<ng-container uiPopconfirm>`. */
@Directive({
  selector: '[uiPopconfirm]',
  hostDirectives: [
    {
      directive: PopconfirmRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'modal',
        'actionsRef',
        'handle',
        'triggerId',
        'defaultTriggerId',
        'onConfirm',
      ],
      outputs: ['openChange', 'openChangeComplete'],
    },
  ],
})
class Popconfirm {}

@Directive({
  selector: '[uiPopconfirmTrigger]',
  hostDirectives: [
    {
      directive: PopconfirmTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'payload', 'handle', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'popconfirm-trigger' },
})
class PopconfirmTrigger {}

/** On an `ng-template`: `<ng-template uiPopconfirmPortal>`. */
@Directive({
  selector: 'ng-template[uiPopconfirmPortal]',
  hostDirectives: [
    {
      directive: PopconfirmPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class PopconfirmPortal {}

/** `<div uiPopconfirmPositioner>`: centered on the trigger, `sideOffset` 8 unless bound. */
@Directive({
  selector: '[uiPopconfirmPositioner]',
  hostDirectives: [
    {
      directive: PopconfirmPositionerPrimitive,
      inputs: [
        'anchor',
        'positionMethod',
        'side',
        'sideOffset',
        'align',
        'alignOffset',
        'collisionBoundary',
        'collisionPadding',
        'sticky',
        'arrowPadding',
        'disableAnchorTracking',
        'collisionAvoidance',
        'className',
        'styleFn',
      ],
    },
  ],
  providers: [
    provideDefaultInputs(PopconfirmPositionerPrimitive, { align: 'center', sideOffset: 8 }),
  ],
  host: { 'data-slot': 'popconfirm-positioner', '[class]': 'computedClass()' },
})
class PopconfirmPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentPositionerClassName, this.userClass()),
  )
}

/** `<div uiPopconfirmPopup>` inside `uiPopconfirmPositioner`: `popover`'s content, narrowed. */
@Directive({
  selector: '[uiPopconfirmPopup]',
  hostDirectives: [
    {
      directive: PopconfirmPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'popconfirm-popup', '[class]': 'computedClass()' },
})
class PopconfirmPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popoverContentClassName, popconfirmPopupClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPopconfirmArrow]',
  hostDirectives: [{ directive: PopconfirmArrowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'popconfirm-arrow', '[class]': 'computedClass()' },
})
class PopconfirmArrow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(popconfirmArrowClassName, this.userClass()))
}

@Directive({
  selector: '[uiPopconfirmHeader]',
  host: { 'data-slot': 'popconfirm-header', '[class]': 'computedClass()' },
})
class PopconfirmHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(popconfirmHeaderClassName, this.userClass()))
}

@Directive({
  selector: '[uiPopconfirmTitle]',
  hostDirectives: [{ directive: PopconfirmTitlePrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'popconfirm-title', '[class]': 'computedClass()' },
})
class PopconfirmTitle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(popconfirmTitleClassName, this.userClass()))
}

@Directive({
  selector: '[uiPopconfirmDescription]',
  hostDirectives: [
    { directive: PopconfirmDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'popconfirm-description', '[class]': 'computedClass()' },
})
class PopconfirmDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(popconfirmDescriptionClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPopconfirmFooter]',
  host: { 'data-slot': 'popconfirm-footer', '[class]': 'computedClass()' },
})
class PopconfirmFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(popconfirmFooterClassName, this.userClass()))
}

@Directive({
  selector: '[uiPopconfirmCancel]',
  hostDirectives: [
    {
      directive: PopconfirmCancelPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'popconfirm-cancel', '[class]': 'computedClass()' },
})
class PopconfirmCancel {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      popconfirmCancelClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiPopconfirmConfirm]',
  hostDirectives: [
    {
      directive: PopconfirmConfirmPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'popconfirm-confirm', '[class]': 'computedClass()' },
})
class PopconfirmConfirm {
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      popconfirmConfirmClassName,
      this.userClass(),
    ),
  )
}

export {
  Popconfirm,
  PopconfirmArrow,
  PopconfirmCancel,
  PopconfirmConfirm,
  PopconfirmDescription,
  PopconfirmFooter,
  PopconfirmHeader,
  PopconfirmPopup,
  PopconfirmPortal,
  PopconfirmPositioner,
  PopconfirmTitle,
  PopconfirmTrigger,
}
