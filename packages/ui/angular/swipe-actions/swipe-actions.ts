import { Directive, computed, input } from '@angular/core'
import {
  SwipeActionsRoot as SwipeActionsRootPrimitive,
  SwipeActionsContent as SwipeActionsContentPrimitive,
  SwipeActionsActions as SwipeActionsActionsPrimitive,
  SwipeActionsAction as SwipeActionsActionPrimitive,
  SwipeActionsTrigger as SwipeActionsTriggerPrimitive,
} from '@hamur/ui-angular/swipe-actions'
import {
  swipeActionsClassName,
  swipeActionsContentClassName,
  swipeActionsActionsClassName,
  swipeActionsActionClassName,
  swipeActionsTriggerClassName,
} from '../../styles/swipe-actions.ts'
import { cn } from '../../styles/utils.ts'
import type { VariantProps } from 'class-variance-authority'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]

type ButtonVariants = VariantProps<typeof buttonVariants>

@Directive({
  selector: '[uiSwipeActions]',
  hostDirectives: [
    {
      directive: SwipeActionsRootPrimitive,
      inputs: [
        'openSide',
        'defaultOpenSide',
        'disabled',
        'fullSwipeThreshold',
        'actionsRef',
        'className',
        'styleFn',
      ],
      outputs: ['openSideChange', 'openSideChangeComplete'],
    },
  ],
  host: { 'data-slot': 'swipe-actions', '[class]': 'computedClass()' },
})
class SwipeActions {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(swipeActionsClassName, this.userClass()))
}

@Directive({
  selector: '[uiSwipeActionsContent]',
  hostDirectives: [{ directive: SwipeActionsContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'swipe-actions-content', '[class]': 'computedClass()' },
})
class SwipeActionsContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(swipeActionsContentClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSwipeActionsActions]',
  hostDirectives: [
    { directive: SwipeActionsActionsPrimitive, inputs: ['side', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'swipe-actions-actions', '[class]': 'computedClass()' },
})
class SwipeActionsActions {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(swipeActionsActionsClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiSwipeActionsAction]',
  hostDirectives: [
    {
      directive: SwipeActionsActionPrimitive,
      inputs: ['disabled', 'nativeButton', 'fullSwipe', 'closeOnClick', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'swipe-actions-action', '[class]': 'computedClass()' },
})
class SwipeActionsAction {
  readonly variant = input<ButtonVariants['variant']>('default')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      swipeActionsActionClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiSwipeActionsTrigger]',
  hostDirectives: [
    {
      directive: SwipeActionsTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'side', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'swipe-actions-trigger', '[class]': 'computedClass()' },
})
class SwipeActionsTrigger {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      swipeActionsTriggerClassName,
      this.userClass(),
    ),
  )
}

export {
  SwipeActions,
  SwipeActionsAction,
  SwipeActionsActions,
  SwipeActionsContent,
  SwipeActionsTrigger,
}
