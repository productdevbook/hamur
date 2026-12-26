import { Directive, computed, inject, input } from '@angular/core'
import {
  RepeaterRoot as RepeaterRootPrimitive,
  RepeaterList as RepeaterListPrimitive,
  RepeaterItem as RepeaterItemPrimitive,
  RepeaterAdd as RepeaterAddPrimitive,
  RepeaterRemove as RepeaterRemovePrimitive,
  RepeaterHandle as RepeaterHandlePrimitive,
  RepeaterMoveButton as RepeaterMoveButtonPrimitive,
  RepeaterUndo as RepeaterUndoPrimitive,
} from '@hamur/ui-angular/repeater'
import {
  repeaterClassName,
  repeaterListClassName,
  repeaterItemClassName,
  repeaterAddClassName,
  repeaterRemoveClassName,
  repeaterHandleClassName,
  repeaterMoveButtonClassName,
  repeaterUndoClassName,
} from '../../styles/repeater.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]

type ButtonVariants = VariantProps<typeof buttonVariants>

@Directive({
  selector: '[uiRepeater]',
  hostDirectives: [
    {
      directive: RepeaterRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'name',
        'min',
        'max',
        'disabled',
        'readOnly',
        'orientation',
        'dragActivator',
        'labels',
        'actionsRef',
        'createItem',
        'getItemKey',
        'itemToStringLabel',
        'canMove',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'repeater', '[class]': 'computedClass()' },
})
class Repeater {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(repeaterClassName, this.userClass()))
}

@Directive({
  selector: '[uiRepeaterList]',
  exportAs: 'uiRepeaterList',
  hostDirectives: [{ directive: RepeaterListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'repeater-list', '[class]': 'computedClass()' },
})
class RepeaterList {
  readonly rows = inject(RepeaterListPrimitive).rows

  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(repeaterListClassName, this.userClass()))
}

@Directive({
  selector: '[uiRepeaterItem]',
  hostDirectives: [{ directive: RepeaterItemPrimitive, inputs: ['value', 'className', 'styleFn'] }],
  host: { 'data-slot': 'repeater-item', '[class]': 'computedClass()' },
})
class RepeaterItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(repeaterItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiRepeaterAdd]',
  hostDirectives: [
    { directive: RepeaterAddPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'repeater-add', '[class]': 'computedClass()' },
})
class RepeaterAdd {
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      repeaterAddClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiRepeaterRemove]',
  hostDirectives: [
    {
      directive: RepeaterRemovePrimitive,
      inputs: ['disabled', 'nativeButton', 'aria-label', 'aria-labelledby', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'repeater-remove', '[class]': 'computedClass()' },
})
class RepeaterRemove {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      repeaterRemoveClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiRepeaterHandle]',
  hostDirectives: [
    {
      directive: RepeaterHandlePrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'repeater-handle', '[class]': 'computedClass()' },
})
class RepeaterHandle {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      repeaterHandleClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiRepeaterMoveButton]',
  hostDirectives: [
    {
      directive: RepeaterMoveButtonPrimitive,
      inputs: [
        'to',
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'repeater-move-button', '[class]': 'computedClass()' },
})
class RepeaterMoveButton {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      repeaterMoveButtonClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiRepeaterUndo]',
  hostDirectives: [
    { directive: RepeaterUndoPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'repeater-undo', '[class]': 'computedClass()' },
})
class RepeaterUndo {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      repeaterUndoClassName,
      this.userClass(),
    ),
  )
}

export {
  Repeater,
  RepeaterAdd,
  RepeaterHandle,
  RepeaterItem,
  RepeaterList,
  RepeaterMoveButton,
  RepeaterRemove,
  RepeaterUndo,
}
