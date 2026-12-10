import { Component, Directive, computed, input } from '@angular/core'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import {
  TreeGroup as TreeSelectGroupPrimitive,
  TreeItem as TreeSelectItemPrimitive,
  TreeItemContent as TreeSelectItemContentPrimitive,
  TreeItemIndicator as TreeSelectItemIndicatorPrimitive,
  TreeItemText as TreeSelectItemTextPrimitive,
  TreeItemToggle as TreeSelectItemTogglePrimitive,
} from '@hamur/ui-angular/tree'
import {
  TreeSelectArrow as TreeSelectArrowPrimitive,
  TreeSelectBackdrop as TreeSelectBackdropPrimitive,
  TreeSelectClear as TreeSelectClearPrimitive,
  TreeSelectEmpty as TreeSelectEmptyPrimitive,
  TreeSelectIcon as TreeSelectIconPrimitive,
  TreeSelectInput as TreeSelectInputPrimitive,
  TreeSelectPopup as TreeSelectPopupPrimitive,
  TreeSelectPortal as TreeSelectPortalPrimitive,
  TreeSelectPositioner as TreeSelectPositionerPrimitive,
  TreeSelectRoot as TreeSelectRootPrimitive,
  TreeSelectStatus as TreeSelectStatusPrimitive,
  TreeSelectTree as TreeSelectTreePrimitive,
  TreeSelectTrigger as TreeSelectTriggerPrimitive,
  TreeSelectValue as TreeSelectValuePrimitive,
} from '@hamur/ui-angular/tree-select'
import type { VariantProps } from 'class-variance-authority'
import {
  treeSelectArrowClassName,
  treeSelectBackdropClassName,
  treeSelectClearClassName,
  treeSelectEmptyClassName,
  treeSelectGroupClassName,
  treeSelectIconClassName,
  treeSelectInputClassName,
  treeSelectItemClassName,
  treeSelectItemContentClassName,
  treeSelectItemIndicatorCheckClassName,
  treeSelectItemIndicatorClassName,
  treeSelectItemIndicatorMixedClassName,
  treeSelectItemTextClassName,
  treeSelectItemToggleClassName,
  treeSelectPopupClassName,
  treeSelectPositionerClassName,
  treeSelectStatusClassName,
  treeSelectTreeClassName,
  treeSelectTriggerClassName,
  treeSelectValueClassName,
} from '../../styles/tree-select.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10), over
// `@hamur/ui-angular/tree-select` with every input and output passed through; the item parts
// are the tree's. The popup is written as `<ng-template uiTreeSelectPortal>` >
// `uiTreeSelectPositioner` > `uiTreeSelectPopup`.

/** On an `ng-container`, as `TreeSelect.Root` has no element: `<ng-container uiTreeSelect>`. */
@Directive({
  selector: '[uiTreeSelect]',
  hostDirectives: [
    {
      directive: TreeSelectRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'modal',
        'actionsRef',
        'id',
        'value',
        'defaultValue',
        'multiple',
        'cascade',
        'cascadeValue',
        'selectable',
        'disallowEmptySelection',
        'expanded',
        'defaultExpanded',
        'expandOnPress',
        'loadChildren',
        'items',
        'getItemChildren',
        'virtualized',
        'itemToStringLabel',
        'itemToStringValue',
        'isItemEqualToValue',
        'isItemDisabled',
        'loopFocus',
        'inputValue',
        'defaultInputValue',
        'filter',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'inputRef',
        'labels',
      ],
      outputs: [
        'valueChange',
        'expandedChange',
        'loadChildrenError',
        'itemHighlighted',
        'highlightChange',
        'inputValueChange',
        'openChange',
        'openChangeComplete',
      ],
    },
  ],
})
class TreeSelect {}

/** `<span uiTreeSelectIcon>`: lucide's Chevron Down unless it has content. */
@Component({
  selector: '[uiTreeSelectIcon]',
  hostDirectives: [{ directive: TreeSelectIconPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-select-icon', '[class]': 'computedClass()' },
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
        <path d="m6 9 6 6 6-6" />
      </svg>
    </ng-content>
  `,
})
class TreeSelectIcon {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeSelectIconClassName, this.userClass()))
}

/** `<button uiTreeSelectTrigger size="sm">`: `select`'s trigger, its content, then the icon. */
@Component({
  selector: '[uiTreeSelectTrigger]',
  imports: [TreeSelectIcon],
  hostDirectives: [
    {
      directive: TreeSelectTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: {
    'data-slot': 'tree-select-trigger',
    '[attr.data-size]': 'size()',
    '[class]': 'computedClass()',
  },
  template: `
    <ng-content />
    <span uiTreeSelectIcon></span>
  `,
})
class TreeSelectTrigger {
  readonly size = input<'sm' | 'default'>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(treeSelectTriggerClassName, this.userClass()),
  )
}

/** `<span uiTreeSelectValue placeholder="Pick a folder">`. */
@Directive({
  selector: '[uiTreeSelectValue]',
  hostDirectives: [
    {
      directive: TreeSelectValuePrimitive,
      inputs: ['placeholder', 'children', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tree-select-value', '[class]': 'computedClass()' },
})
class TreeSelectValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeSelectValueClassName, this.userClass()))
}

/**
 * `<button uiTreeSelectClear>`: a ghost icon button with lucide's X unless it has content, named
 * "Clear" as Base UI names it without content (an `aria-label` written on it wins).
 */
@Component({
  selector: '[uiTreeSelectClear]',
  hostDirectives: [
    { directive: TreeSelectClearPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'tree-select-clear', 'aria-label': 'Clear', '[class]': 'computedClass()' },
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
    </ng-content>
  `,
})
class TreeSelectClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      treeSelectClearClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiTreeSelectPortal>`. */
@Directive({
  selector: 'ng-template[uiTreeSelectPortal]',
  hostDirectives: [
    {
      directive: TreeSelectPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class TreeSelectPortal {}

@Directive({
  selector: '[uiTreeSelectBackdrop]',
  hostDirectives: [{ directive: TreeSelectBackdropPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-select-backdrop', '[class]': 'computedClass()' },
})
class TreeSelectBackdrop {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(treeSelectBackdropClassName, this.userClass()),
  )
}

/** `<div uiTreeSelectPositioner>`: `sideOffset` is 4 unless bound. */
@Directive({
  selector: '[uiTreeSelectPositioner]',
  hostDirectives: [
    {
      directive: TreeSelectPositionerPrimitive,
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
  providers: [provideDefaultInputs(PopoverPositioner, { sideOffset: 4 })],
  host: { 'data-slot': 'tree-select-positioner', '[class]': 'computedClass()' },
})
class TreeSelectPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(treeSelectPositionerClassName, this.userClass()),
  )
}

/** `<div uiTreeSelectPopup>` inside `uiTreeSelectPositioner`: `select`'s popup. */
@Directive({
  selector: '[uiTreeSelectPopup]',
  hostDirectives: [
    {
      directive: TreeSelectPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tree-select-popup', '[class]': 'computedClass()' },
})
class TreeSelectPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeSelectPopupClassName, this.userClass()))
}

@Directive({
  selector: '[uiTreeSelectArrow]',
  hostDirectives: [{ directive: TreeSelectArrowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-select-arrow', '[class]': 'computedClass()' },
})
class TreeSelectArrow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeSelectArrowClassName, this.userClass()))
}

/** `<input uiTreeSelectInput placeholder="Filter">`: filters the tree, focus stays in it. */
@Directive({
  selector: '[uiTreeSelectInput]',
  hostDirectives: [{ directive: TreeSelectInputPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-select-input', '[class]': 'computedClass()' },
})
class TreeSelectInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeSelectInputClassName, this.userClass()))
}

/** `<div uiTreeSelectTree>` inside the popup, around the `uiTreeSelectItem`s. */
@Directive({
  selector: '[uiTreeSelectTree]',
  hostDirectives: [{ directive: TreeSelectTreePrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'tree-select-tree', '[class]': 'computedClass()' },
})
class TreeSelectTree {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeSelectTreeClassName, this.userClass()))
}

@Directive({
  selector: '[uiTreeSelectItem]',
  hostDirectives: [
    {
      directive: TreeSelectItemPrimitive,
      inputs: [
        'value',
        'label',
        'disabled',
        'selectable',
        'expandable',
        'active',
        'index',
        'id',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'tree-select-item', '[class]': 'computedClass()' },
})
class TreeSelectItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeSelectItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiTreeSelectItemContent]',
  hostDirectives: [{ directive: TreeSelectItemContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-select-item-content', '[class]': 'computedClass()' },
})
class TreeSelectItemContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(treeSelectItemContentClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiTreeSelectItemToggle]',
  hostDirectives: [
    { directive: TreeSelectItemTogglePrimitive, inputs: ['keepMounted', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'tree-select-item-toggle', '[class]': 'computedClass()' },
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
        <path d="m9 18 6-6-6-6" />
      </svg>
    </ng-content>
  `,
})
class TreeSelectItemToggle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(treeSelectItemToggleClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiTreeSelectItemIndicator]',
  hostDirectives: [
    {
      directive: TreeSelectItemIndicatorPrimitive,
      inputs: ['keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tree-select-item-indicator', '[class]': 'computedClass()' },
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
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [attr.class]="mixedClassName"
      >
        <path d="M5 12h14" />
      </svg>
    </ng-content>
  `,
})
class TreeSelectItemIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly checkClassName = treeSelectItemIndicatorCheckClassName
  protected readonly mixedClassName = treeSelectItemIndicatorMixedClassName
  protected readonly computedClass = computed(() =>
    cn(treeSelectItemIndicatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTreeSelectItemText]',
  hostDirectives: [{ directive: TreeSelectItemTextPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-select-item-text', '[class]': 'computedClass()' },
})
class TreeSelectItemText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(treeSelectItemTextClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTreeSelectGroup]',
  hostDirectives: [
    {
      directive: TreeSelectGroupPrimitive,
      inputs: ['keepMounted', 'hiddenUntilFound', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tree-select-group', '[class]': 'computedClass()' },
})
class TreeSelectGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeSelectGroupClassName, this.userClass()))
}

@Directive({
  selector: '[uiTreeSelectEmpty]',
  hostDirectives: [{ directive: TreeSelectEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-select-empty', '[class]': 'computedClass()' },
})
class TreeSelectEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeSelectEmptyClassName, this.userClass()))
}

@Directive({
  selector: '[uiTreeSelectStatus]',
  hostDirectives: [{ directive: TreeSelectStatusPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-select-status', '[class]': 'computedClass()' },
})
class TreeSelectStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeSelectStatusClassName, this.userClass()))
}

export {
  TreeSelect,
  TreeSelectArrow,
  TreeSelectBackdrop,
  TreeSelectClear,
  TreeSelectEmpty,
  TreeSelectGroup,
  TreeSelectIcon,
  TreeSelectInput,
  TreeSelectItem,
  TreeSelectItemContent,
  TreeSelectItemIndicator,
  TreeSelectItemText,
  TreeSelectItemToggle,
  TreeSelectPopup,
  TreeSelectPortal,
  TreeSelectPositioner,
  TreeSelectStatus,
  TreeSelectTree,
  TreeSelectTrigger,
  TreeSelectValue,
}
