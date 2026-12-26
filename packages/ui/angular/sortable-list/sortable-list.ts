import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  SortableListHandle as SortableListHandlePrimitive,
  SortableListItem as SortableListItemPrimitive,
  SortableListList as SortableListListPrimitive,
  SortableListMoveButton as SortableListMoveButtonPrimitive,
  SortableListRoot as SortableListRootPrimitive,
} from '@hamur/ui-angular/sortable-list'
import {
  sortableListClassName,
  sortableListHandleClassName,
  sortableListHorizontalIconClassName,
  sortableListIconClassName,
  sortableListItemClassName,
  sortableListListClassName,
  sortableListMoveButtonClassName,
  sortableListMoveHorizontalIconClassName,
  sortableListVerticalIconClassName,
} from '../../styles/sortable-list.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]
type SortableListMoveTarget = 'previous' | 'next' | 'first' | 'last'

const moveIcons: Record<SortableListMoveTarget, { vertical: string[]; horizontal: string[] }> = {
  previous: { vertical: ['m18 15-6-6-6 6'], horizontal: ['m15 18-6-6 6-6'] },
  next: { vertical: ['m6 9 6 6 6-6'], horizontal: ['m9 18 6-6-6-6'] },
  first: {
    vertical: ['m17 11-5-5-5 5', 'm17 18-5-5-5 5'],
    horizontal: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
  },
  last: {
    vertical: ['m7 6 5 5 5-5', 'm7 13 5 5 5-5'],
    horizontal: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'],
  },
}

@Directive({
  selector: '[uiSortableList]',
  hostDirectives: [
    {
      directive: SortableListRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'isItemEqualToValue',
        'itemToStringLabel',
        'itemToStringValue',
        'canMove',
        'orientation',
        'dragActivator',
        'longPressDelay',
        'disabled',
        'readOnly',
        'name',
        'form',
        'labels',
        'actionsRef',
        'id',
        'className',
        'styleFn',
        'valueChangeAction',
        'onActionError',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'sortable-list', '[class]': 'computedClass()' },
})
class SortableList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sortableListClassName, this.userClass()))
}

@Directive({
  selector: '[uiSortableListList]',
  exportAs: 'uiSortableListList',
  hostDirectives: [{ directive: SortableListListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'sortable-list-list', '[class]': 'computedClass()' },
})
class SortableListList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  readonly items = inject(SortableListListPrimitive).items
  protected readonly computedClass = computed(() => cn(sortableListListClassName, this.userClass()))
}

@Directive({
  selector: '[uiSortableListItem]',
  hostDirectives: [
    { directive: SortableListItemPrimitive, inputs: ['value', 'disabled', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'sortable-list-item', '[class]': 'computedClass()' },
})
class SortableListItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(sortableListItemClassName, this.userClass()))
}

@Component({
  selector: '[uiSortableListHandle]',
  hostDirectives: [
    {
      directive: SortableListHandlePrimitive,
      inputs: [
        'nativeButton',
        'focusableWhenDisabled',
        'aria-label',
        'aria-labelledby',
        'aria-describedby',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'sortable-list-handle', '[class]': 'computedClass()' },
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
        [attr.class]="verticalClassName"
      >
        @for (dot of verticalDots; track dot[0] + '-' + dot[1]) {
          <circle [attr.cx]="dot[0]" [attr.cy]="dot[1]" r="1" />
        }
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
        [attr.class]="horizontalClassName"
      >
        @for (dot of horizontalDots; track dot[0] + '-' + dot[1]) {
          <circle [attr.cx]="dot[0]" [attr.cy]="dot[1]" r="1" />
        }
      </svg>
    </ng-content>
  `,
})
class SortableListHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly verticalDots = [
    [9, 12],
    [9, 5],
    [9, 19],
    [15, 12],
    [15, 5],
    [15, 19],
  ]
  protected readonly horizontalDots = [
    [12, 9],
    [19, 9],
    [5, 9],
    [12, 15],
    [19, 15],
    [5, 15],
  ]
  protected readonly verticalClassName = cn(
    sortableListIconClassName,
    sortableListVerticalIconClassName,
  )
  protected readonly horizontalClassName = cn(
    sortableListIconClassName,
    sortableListHorizontalIconClassName,
  )
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      sortableListHandleClassName,
      this.userClass(),
    ),
  )
}

@Component({
  selector: '[uiSortableListMoveButton]',
  hostDirectives: [
    {
      directive: SortableListMoveButtonPrimitive,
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
  host: { 'data-slot': 'sortable-list-move-button', '[class]': 'computedClass()' },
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
        [attr.class]="verticalClassName"
      >
        @for (d of icon().vertical; track d) {
          <path [attr.d]="d" />
        }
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
        [attr.class]="horizontalClassName"
      >
        @for (d of icon().horizontal; track d) {
          <path [attr.d]="d" />
        }
      </svg>
    </ng-content>
  `,
})
class SortableListMoveButton {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly to = inject(SortableListMoveButtonPrimitive).to
  protected readonly icon = computed(() => moveIcons[this.to()])
  protected readonly verticalClassName = cn(
    sortableListIconClassName,
    sortableListVerticalIconClassName,
  )
  protected readonly horizontalClassName = cn(
    sortableListIconClassName,
    sortableListMoveHorizontalIconClassName,
  )
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'icon-xs' }),
      sortableListMoveButtonClassName,
      this.userClass(),
    ),
  )
}

export {
  SortableList,
  SortableListHandle,
  SortableListItem,
  SortableListList,
  SortableListMoveButton,
}
