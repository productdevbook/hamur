import { Component, Directive, computed, input } from '@angular/core'
import {
  GridListEmpty as GridListEmptyPrimitive,
  GridListGroup as GridListGroupPrimitive,
  GridListGroupLabel as GridListGroupLabelPrimitive,
  GridListItem as GridListItemPrimitive,
  GridListItemContent as GridListItemContentPrimitive,
  GridListItemDescription as GridListItemDescriptionPrimitive,
  GridListItemHandle as GridListItemHandlePrimitive,
  GridListItemIndicator as GridListItemIndicatorPrimitive,
  GridListItemText as GridListItemTextPrimitive,
  GridListRoot as GridListRootPrimitive,
} from '@hamur/ui-angular/grid-list'
import {
  gridListClassName,
  gridListEmptyClassName,
  gridListGroupClassName,
  gridListGroupLabelClassName,
  gridListItemClassName,
  gridListItemContentClassName,
  gridListItemDescriptionClassName,
  gridListItemHandleClassName,
  gridListItemIndicatorCheckClassName,
  gridListItemIndicatorClassName,
  gridListItemTextClassName,
} from '../../styles/grid-list.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/grid-list.md, decision 40), over
// `@hamur/ui-angular/grid-list` with every input and output passed through.

/** `<div uiGridList aria-label="Files" selectable>` around the `uiGridListItem`s. */
@Directive({
  selector: '[uiGridList]',
  hostDirectives: [
    {
      directive: GridListRootPrimitive,
      inputs: [
        'value',
        'defaultValue',
        'selectable',
        'multiple',
        'disallowEmptySelection',
        'selectOnPress',
        'isItemEqualToValue',
        'layout',
        'orientation',
        'columns',
        'loopFocus',
        'disabled',
        'highlightedValue',
        'items',
        'virtualized',
        'itemToStringLabel',
        'isItemDisabled',
        'allowMove',
        'canMove',
        'actionsRef',
        'labels',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'highlightChange', 'itemHighlighted', 'itemMove'],
    },
  ],
  host: { 'data-slot': 'grid-list', '[class]': 'computedClass()' },
})
class GridList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(gridListClassName, this.userClass()))
}

/** `<div uiGridListItem value="report">` around one `uiGridListItemContent`. */
@Directive({
  selector: '[uiGridListItem]',
  hostDirectives: [
    {
      directive: GridListItemPrimitive,
      inputs: [
        'value',
        'label',
        'disabled',
        'selectable',
        'onAction',
        'index',
        'id',
        'className',
        'styleFn',
      ],
    },
  ],
  host: { 'data-slot': 'grid-list-item', '[class]': 'computedClass()' },
})
class GridListItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(gridListItemClassName, this.userClass()))
}

/** `<div uiGridListItemContent>`: the row's one cell, holding its text and its controls. */
@Directive({
  selector: '[uiGridListItemContent]',
  hostDirectives: [{ directive: GridListItemContentPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'grid-list-item-content', '[class]': 'computedClass()' },
})
class GridListItemContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(gridListItemContentClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiGridListItemText]',
  hostDirectives: [
    { directive: GridListItemTextPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'grid-list-item-text', '[class]': 'computedClass()' },
})
class GridListItemText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(gridListItemTextClassName, this.userClass()))
}

@Directive({
  selector: '[uiGridListItemDescription]',
  hostDirectives: [
    { directive: GridListItemDescriptionPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'grid-list-item-description', '[class]': 'computedClass()' },
})
class GridListItemDescription {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(gridListItemDescriptionClassName, this.userClass()),
  )
}

/**
 * `<span uiGridListItemIndicator>`: lucide's Check, unless it has content; in a `multiple` list a
 * checkbox's box.
 */
@Component({
  selector: '[uiGridListItemIndicator]',
  hostDirectives: [
    {
      directive: GridListItemIndicatorPrimitive,
      inputs: ['keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'grid-list-item-indicator', '[class]': 'computedClass()' },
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
class GridListItemIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly checkClassName = gridListItemIndicatorCheckClassName
  protected readonly computedClass = computed(() =>
    cn(gridListItemIndicatorClassName, this.userClass()),
  )
}

/** `<span uiGridListItemHandle>`: lucide's Grip Vertical, unless it has content. */
@Component({
  selector: '[uiGridListItemHandle]',
  hostDirectives: [{ directive: GridListItemHandlePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'grid-list-item-handle', '[class]': 'computedClass()' },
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
        <circle cx="9" cy="12" r="1" />
        <circle cx="9" cy="5" r="1" />
        <circle cx="9" cy="19" r="1" />
        <circle cx="15" cy="12" r="1" />
        <circle cx="15" cy="5" r="1" />
        <circle cx="15" cy="19" r="1" />
      </svg>
    </ng-content>
  `,
})
class GridListItemHandle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(gridListItemHandleClassName, this.userClass()),
  )
}

/** `<div uiGridListGroup aria-labelledby>` around a `uiGridListGroupLabel` and its rows. */
@Directive({
  selector: '[uiGridListGroup]',
  hostDirectives: [{ directive: GridListGroupPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'grid-list-group', '[class]': 'computedClass()' },
})
class GridListGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(gridListGroupClassName, this.userClass()))
}

@Directive({
  selector: '[uiGridListGroupLabel]',
  hostDirectives: [
    { directive: GridListGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'grid-list-group-label', '[class]': 'computedClass()' },
})
class GridListGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(gridListGroupLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiGridListEmpty]',
  hostDirectives: [{ directive: GridListEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'grid-list-empty', '[class]': 'computedClass()' },
})
class GridListEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(gridListEmptyClassName, this.userClass()))
}

export {
  GridList,
  GridListEmpty,
  GridListGroup,
  GridListGroupLabel,
  GridListItem,
  GridListItemContent,
  GridListItemDescription,
  GridListItemHandle,
  GridListItemIndicator,
  GridListItemText,
}
