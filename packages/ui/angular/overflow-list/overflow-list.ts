import { Directive, computed, inject, input } from '@angular/core'
import {
  OverflowListIndicator as OverflowListIndicatorPrimitive,
  OverflowListItem as OverflowListItemPrimitive,
  OverflowListRoot as OverflowListRootPrimitive,
} from '@hamur/ui-angular/overflow-list'
import {
  overflowListClassName,
  overflowListIndicatorClassName,
  overflowListItemClassName,
} from '../../styles/overflow-list.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<div uiOverflowList>`: the hidden Items are `#list="hamurOverflowListRoot"`'s `hiddenItems()`. */
@Directive({
  selector: '[uiOverflowList]',
  exportAs: 'uiOverflowList',
  hostDirectives: [
    {
      directive: OverflowListRootPrimitive,
      inputs: [
        'orientation',
        'collapseFrom',
        'maxVisibleItems',
        'labels',
        'actionsRef',
        'renderBeforeHydration',
        'onHiddenItemsChange',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'overflow-list', '[class]': 'computedClass()' },
})
class OverflowList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  /** The hidden Items, in order, as `{ value, index }`. */
  readonly hiddenItems = inject(OverflowListRootPrimitive).hiddenItems

  protected readonly computedClass = computed(() => cn(overflowListClassName, this.userClass()))
}

@Directive({
  selector: '[uiOverflowListItem]',
  hostDirectives: [
    {
      directive: OverflowListItemPrimitive,
      inputs: ['value', 'pinned', 'priority', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'overflow-list-item', '[class]': 'computedClass()' },
})
class OverflowListItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(overflowListItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiOverflowListIndicator]',
  exportAs: 'uiOverflowListIndicator',
  hostDirectives: [
    {
      directive: OverflowListIndicatorPrimitive,
      inputs: ['alwaysVisible', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'overflow-list-indicator', '[class]': 'computedClass()' },
})
class OverflowListIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  /** The Indicator's state: `hiddenCount` and `label`. */
  readonly state = inject(OverflowListIndicatorPrimitive).state

  protected readonly computedClass = computed(() =>
    cn(overflowListIndicatorClassName, this.userClass()),
  )
}

export { OverflowList, OverflowListIndicator, OverflowListItem }
