import { Component, Directive, booleanAttribute, computed, input } from '@angular/core'
import {
  JsonTreeViewCount as JsonTreeViewCountPrimitive,
  JsonTreeViewGroup as JsonTreeViewGroupPrimitive,
  JsonTreeViewItem as JsonTreeViewItemPrimitive,
  JsonTreeViewItemContent as JsonTreeViewItemContentPrimitive,
  JsonTreeViewItemTemplate as JsonTreeViewItemTemplatePrimitive,
  JsonTreeViewItemToggle as JsonTreeViewItemTogglePrimitive,
  JsonTreeViewKey as JsonTreeViewKeyPrimitive,
  JsonTreeViewRoot as JsonTreeViewRootPrimitive,
  JsonTreeViewValue as JsonTreeViewValuePrimitive,
} from '@hamur/ui-angular/json-tree-view'
import type { JsonTreeViewTemplateContext } from '@hamur/ui-angular/json-tree-view'
import {
  jsonTreeViewClassName,
  jsonTreeViewCountClassName,
  jsonTreeViewGroupClassName,
  jsonTreeViewItemClassName,
  jsonTreeViewItemContentClassName,
  jsonTreeViewItemToggleClassName,
  jsonTreeViewKeyClassName,
  jsonTreeViewValueClassName,
} from '../../styles/json-tree-view.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<div uiJsonTreeViewItem>` */
@Directive({
  selector: '[uiJsonTreeViewItem]',
  hostDirectives: [
    {
      directive: JsonTreeViewItemPrimitive,
      inputs: ['node', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'json-tree-view-item', '[class]': 'computedClass()' },
})
class JsonTreeViewItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(jsonTreeViewItemClassName, this.userClass()))
}

/** `<div uiJsonTreeViewItemContent>` */
@Directive({
  selector: '[uiJsonTreeViewItemContent]',
  hostDirectives: [
    {
      directive: JsonTreeViewItemContentPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'json-tree-view-item-content', '[class]': 'computedClass()' },
})
class JsonTreeViewItemContent {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(jsonTreeViewItemContentClassName, this.userClass()),
  )
}

/**
 * `<div uiJsonTreeViewGroup>`: the members of its item, shown while it is open. The headless
 * Group is a component, which cannot be a host directive, so this wraps it in an element that
 * takes no box of its own.
 */
@Component({
  selector: '[uiJsonTreeViewGroup]',
  imports: [JsonTreeViewGroupPrimitive],
  host: { class: 'contents' },
  template: `
    <div
      hamurJsonTreeViewGroup
      data-slot="json-tree-view-group"
      [keepMounted]="keepMounted()"
      [hiddenUntilFound]="hiddenUntilFound()"
      [class]="computedClass()"
    ></div>
  `,
})
class JsonTreeViewGroup {
  readonly keepMounted = input(false, { transform: booleanAttribute })
  readonly hiddenUntilFound = input(false, { transform: booleanAttribute })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(jsonTreeViewGroupClassName, this.userClass()),
  )
}

/** `<div uiJsonTreeView>` */
@Directive({
  selector: '[uiJsonTreeView]',
  hostDirectives: [
    {
      directive: JsonTreeViewRootPrimitive,
      inputs: [
        'value',
        'expanded',
        'defaultExpanded',
        'defaultExpandedDepth',
        'sortKeys',
        'rangeThreshold',
        'query',
        'queryTarget',
        'copyable',
        'virtualized',
        'loopFocus',
        'labels',
        'id',
        'getCopyText',
        'className',
        'styleFn',
      ],
      outputs: [
        'expandedChange',
        'matchCountChange',
        'itemCopy',
        'highlightChange',
        'itemHighlighted',
      ],
    },
  ],
  host: { 'data-slot': 'json-tree-view', '[class]': 'computedClass()' },
})
class JsonTreeView {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(jsonTreeViewClassName, this.userClass()))
}

/** `<bdi uiJsonTreeViewKey>` */
@Directive({
  selector: '[uiJsonTreeViewKey]',
  hostDirectives: [
    {
      directive: JsonTreeViewKeyPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'json-tree-view-key', '[class]': 'computedClass()' },
})
class JsonTreeViewKey {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(jsonTreeViewKeyClassName, this.userClass()))
}

/** `<bdi uiJsonTreeViewValue>` */
@Directive({
  selector: '[uiJsonTreeViewValue]',
  hostDirectives: [
    {
      directive: JsonTreeViewValuePrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'json-tree-view-value', '[class]': 'computedClass()' },
})
class JsonTreeViewValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(jsonTreeViewValueClassName, this.userClass()),
  )
}

/** `<span uiJsonTreeViewCount>` */
@Directive({
  selector: '[uiJsonTreeViewCount]',
  hostDirectives: [
    {
      directive: JsonTreeViewCountPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'json-tree-view-count', '[class]': 'computedClass()' },
})
class JsonTreeViewCount {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(jsonTreeViewCountClassName, this.userClass()),
  )
}

/** `<span uiJsonTreeViewItemToggle>`, with its default content unless it has content of its own. */
@Component({
  selector: '[uiJsonTreeViewItemToggle]',
  hostDirectives: [
    {
      directive: JsonTreeViewItemTogglePrimitive,
      inputs: ['keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'json-tree-view-item-toggle', '[class]': 'computedClass()' },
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
class JsonTreeViewItemToggle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(jsonTreeViewItemToggleClassName, this.userClass()),
  )
}

/**
 * `<ng-template uiJsonTreeViewItemTemplate let-node>`: the row of a node, which the Root renders for
 * each top-level node and each `uiJsonTreeViewGroup` for its members. Write the item in it.
 */
@Directive({
  selector: 'ng-template[uiJsonTreeViewItemTemplate]',
  hostDirectives: [JsonTreeViewItemTemplatePrimitive],
})
class JsonTreeViewItemTemplate {
  static ngTemplateContextGuard(
    _directive: JsonTreeViewItemTemplate,
    _context: unknown,
  ): _context is JsonTreeViewTemplateContext {
    return true
  }
}

export {
  JsonTreeView,
  JsonTreeViewCount,
  JsonTreeViewGroup,
  JsonTreeViewItem,
  JsonTreeViewItemContent,
  JsonTreeViewItemTemplate,
  JsonTreeViewItemToggle,
  JsonTreeViewKey,
  JsonTreeViewValue,
}
