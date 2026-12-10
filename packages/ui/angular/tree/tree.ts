import { Component, Directive, computed, input } from '@angular/core'
import {
  TreeEmpty as TreeEmptyPrimitive,
  TreeGroup as TreeGroupPrimitive,
  TreeItem as TreeItemPrimitive,
  TreeItemContent as TreeItemContentPrimitive,
  TreeItemIndicator as TreeItemIndicatorPrimitive,
  TreeItemText as TreeItemTextPrimitive,
  TreeItemToggle as TreeItemTogglePrimitive,
  TreeRoot as TreeRootPrimitive,
} from '@hamur/ui-angular/tree'
import {
  treeClassName,
  treeEmptyClassName,
  treeGroupClassName,
  treeItemClassName,
  treeItemContentClassName,
  treeItemIndicatorCheckClassName,
  treeItemIndicatorClassName,
  treeItemIndicatorMixedClassName,
  treeItemTextClassName,
  treeItemToggleClassName,
} from '../../styles/tree.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10), over
// `@hamur/ui-angular/tree` with every input and output passed through.

/** `<div uiTree aria-label="Files" [defaultExpanded]="['src']">` around the `uiTreeItem`s. */
@Directive({
  selector: '[uiTree]',
  hostDirectives: [
    {
      directive: TreeRootPrimitive,
      inputs: [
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
        'highlightedValue',
        'orientation',
        'loopFocus',
        'allowMove',
        'canMove',
        'actionsRef',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'inputRef',
        'labels',
        'className',
        'styleFn',
      ],
      outputs: [
        'valueChange',
        'expandedChange',
        'loadChildrenError',
        'itemMove',
        'itemHighlighted',
        'highlightChange',
      ],
    },
  ],
  host: { 'data-slot': 'tree', '[class]': 'computedClass()' },
})
class Tree {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeClassName, this.userClass()))
}

/** `<div uiTreeItem value="src">` around a `uiTreeItemContent` and, for a parent, a `uiTreeGroup`. */
@Directive({
  selector: '[uiTreeItem]',
  hostDirectives: [
    {
      directive: TreeItemPrimitive,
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
  host: { 'data-slot': 'tree-item', '[class]': 'computedClass()' },
})
class TreeItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeItemClassName, this.userClass()))
}

/** `<div uiTreeItemContent>`: the row, indented by its level. */
@Directive({
  selector: '[uiTreeItemContent]',
  hostDirectives: [{ directive: TreeItemContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-item-content', '[class]': 'computedClass()' },
})
class TreeItemContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeItemContentClassName, this.userClass()))
}

/** `<span uiTreeItemToggle>`: lucide's Chevron Right, turned down while open, unless it has content. */
@Component({
  selector: '[uiTreeItemToggle]',
  hostDirectives: [
    { directive: TreeItemTogglePrimitive, inputs: ['keepMounted', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'tree-item-toggle', '[class]': 'computedClass()' },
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
class TreeItemToggle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeItemToggleClassName, this.userClass()))
}

/**
 * `<span uiTreeItemIndicator>`: lucide's Check, or Minus while mixed, unless it has content; in a
 * `multiple` tree a checkbox's box.
 */
@Component({
  selector: '[uiTreeItemIndicator]',
  hostDirectives: [
    { directive: TreeItemIndicatorPrimitive, inputs: ['keepMounted', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'tree-item-indicator', '[class]': 'computedClass()' },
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
class TreeItemIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly checkClassName = treeItemIndicatorCheckClassName
  protected readonly mixedClassName = treeItemIndicatorMixedClassName
  protected readonly computedClass = computed(() =>
    cn(treeItemIndicatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTreeItemText]',
  hostDirectives: [{ directive: TreeItemTextPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-item-text', '[class]': 'computedClass()' },
})
class TreeItemText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeItemTextClassName, this.userClass()))
}

/** `<div uiTreeGroup>`: the children of its item, shown while it is open. */
@Directive({
  selector: '[uiTreeGroup]',
  hostDirectives: [
    {
      directive: TreeGroupPrimitive,
      inputs: ['keepMounted', 'hiddenUntilFound', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'tree-group', '[class]': 'computedClass()' },
})
class TreeGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeGroupClassName, this.userClass()))
}

@Directive({
  selector: '[uiTreeEmpty]',
  hostDirectives: [{ directive: TreeEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'tree-empty', '[class]': 'computedClass()' },
})
class TreeEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treeEmptyClassName, this.userClass()))
}

export {
  Tree,
  TreeEmpty,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
}
