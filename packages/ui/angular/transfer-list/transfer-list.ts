import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  TransferListAction as TransferListActionPrimitive,
  TransferListEmpty as TransferListEmptyPrimitive,
  TransferListFilter as TransferListFilterPrimitive,
  TransferListItem as TransferListItemPrimitive,
  TransferListItemIndicator as TransferListItemIndicatorPrimitive,
  TransferListItemText as TransferListItemTextPrimitive,
  TransferListLabel as TransferListLabelPrimitive,
  TransferListList as TransferListListPrimitive,
  TransferListRoot as TransferListRootPrimitive,
  TransferListSource as TransferListSourcePrimitive,
  TransferListTarget as TransferListTargetPrimitive,
} from '@hamur/ui-angular/transfer-list'
import type { TransferListActionState } from '@hamur/ui-angular/transfer-list'
import type { VariantProps } from 'class-variance-authority'
import {
  transferListActionClassName,
  transferListActionIconClassName,
  transferListActionsClassName,
  transferListClassName,
  transferListEmptyClassName,
  transferListFilterClassName,
  transferListItemClassName,
  transferListItemIndicatorCheckClassName,
  transferListItemIndicatorClassName,
  transferListItemTextClassName,
  transferListLabelClassName,
  transferListListClassName,
  transferListSourceClassName,
  transferListTargetClassName,
} from '../../styles/transfer-list.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]
type TransferListActionName = TransferListActionState['action']

const actionIcons: Record<TransferListActionName, string[]> = {
  moveToTarget: ['m9 18 6-6-6-6'],
  moveAllToTarget: ['m6 17 5-5-5-5', 'm13 17 5-5-5-5'],
  moveToSource: ['m15 18-6-6 6-6'],
  moveAllToSource: ['m11 17-5-5 5-5', 'm18 17-5-5 5-5'],
  moveUp: ['m18 15-6-6-6 6'],
  moveDown: ['m6 9 6 6 6-6'],
}

@Directive({
  selector: '[uiTransferList]',
  hostDirectives: [
    {
      directive: TransferListRootPrimitive,
      inputs: [
        'items',
        'value',
        'defaultValue',
        'itemToStringLabel',
        'itemToStringValue',
        'isItemEqualToValue',
        'isItemDisabled',
        'filter',
        'reorderable',
        'allowDrag',
        'moveOnDoubleClick',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'inputRef',
        'labels',
        'actionsRef',
        'id',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'transfer-list', '[class]': 'computedClass()' },
})
class TransferList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(transferListClassName, this.userClass()))
}

@Directive({
  selector: '[uiTransferListSource]',
  hostDirectives: [{ directive: TransferListSourcePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'transfer-list-source', '[class]': 'computedClass()' },
})
class TransferListSource {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(transferListSourceClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTransferListTarget]',
  hostDirectives: [{ directive: TransferListTargetPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'transfer-list-target', '[class]': 'computedClass()' },
})
class TransferListTarget {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(transferListTargetClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTransferListLabel]',
  hostDirectives: [
    { directive: TransferListLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'transfer-list-label', '[class]': 'computedClass()' },
})
class TransferListLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(transferListLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTransferListFilter]',
  hostDirectives: [
    {
      directive: TransferListFilterPrimitive,
      inputs: ['value', 'defaultValue', 'disabled', 'id', 'className', 'styleFn'],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'transfer-list-filter', '[class]': 'computedClass()' },
})
class TransferListFilter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(transferListFilterClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTransferListList]',
  exportAs: 'uiTransferListList',
  hostDirectives: [
    {
      directive: TransferListListPrimitive,
      inputs: [
        'orientation',
        'loopFocus',
        'virtualized',
        'highlightedValue',
        'selection',
        'defaultSelection',
        'className',
        'styleFn',
      ],
      outputs: ['highlightChange', 'itemHighlighted', 'selectionChange'],
    },
  ],
  host: { 'data-slot': 'transfer-list-list', '[class]': 'computedClass()' },
})
class TransferListList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  readonly shown = inject(TransferListListPrimitive).shown
  protected readonly computedClass = computed(() => cn(transferListListClassName, this.userClass()))
}

@Directive({
  selector: '[uiTransferListItem]',
  hostDirectives: [
    { directive: TransferListItemPrimitive, inputs: ['value', 'index', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'transfer-list-item', '[class]': 'computedClass()' },
})
class TransferListItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(transferListItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiTransferListItemText]',
  hostDirectives: [TransferListItemTextPrimitive],
  host: { 'data-slot': 'transfer-list-item-text', '[class]': 'computedClass()' },
})
class TransferListItemText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(transferListItemTextClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiTransferListItemIndicator]',
  hostDirectives: [{ directive: TransferListItemIndicatorPrimitive, inputs: ['keepMounted'] }],
  host: { 'data-slot': 'transfer-list-item-indicator', '[class]': 'computedClass()' },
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
        [attr.class]="checkClassName"
      >
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </ng-content>
  `,
})
class TransferListItemIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly checkClassName = transferListItemIndicatorCheckClassName
  protected readonly computedClass = computed(() =>
    cn(transferListItemIndicatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTransferListEmpty]',
  hostDirectives: [{ directive: TransferListEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'transfer-list-empty', '[class]': 'computedClass()' },
})
class TransferListEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(transferListEmptyClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTransferListActions]',
  host: { 'data-slot': 'transfer-list-actions', '[class]': 'computedClass()' },
})
class TransferListActions {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(transferListActionsClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiTransferListAction]',
  hostDirectives: [
    {
      directive: TransferListActionPrimitive,
      inputs: ['action', 'nativeButton', 'focusableWhenDisabled', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'transfer-list-action', '[class]': 'computedClass()' },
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
        [attr.class]="iconClassName()"
      >
        @for (d of icon(); track d) {
          <path [attr.d]="d" />
        }
      </svg>
    </ng-content>
  `,
})
class TransferListAction {
  readonly variant = input<ButtonVariants['variant']>('outline')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  private readonly action = inject(TransferListActionPrimitive).action
  protected readonly icon = computed(() => actionIcons[this.action()])
  protected readonly iconClassName = computed(() =>
    this.action() === 'moveUp' || this.action() === 'moveDown'
      ? null
      : transferListActionIconClassName,
  )
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      transferListActionClassName,
      this.userClass(),
    ),
  )
}

export {
  TransferList,
  TransferListAction,
  TransferListActions,
  TransferListEmpty,
  TransferListFilter,
  TransferListItem,
  TransferListItemIndicator,
  TransferListItemText,
  TransferListLabel,
  TransferListList,
  TransferListSource,
  TransferListTarget,
}
