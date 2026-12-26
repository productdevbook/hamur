import { Directive, computed, input } from '@angular/core'
import {
  TableOfContentsRoot as TableOfContentsRootPrimitive,
  TableOfContentsList as TableOfContentsListPrimitive,
  TableOfContentsItem as TableOfContentsItemPrimitive,
  TableOfContentsLink as TableOfContentsLinkPrimitive,
} from '@hamur/ui-angular/table-of-contents'
import {
  tableOfContentsClassName,
  tableOfContentsListClassName,
  tableOfContentsItemClassName,
  tableOfContentsLinkClassName,
} from '../../styles/table-of-contents.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

@Directive({
  selector: '[uiTableOfContents]',
  hostDirectives: [
    {
      directive: TableOfContentsRootPrimitive,
      inputs: ['value', 'defaultValue', 'focusTarget', 'labels', 'className', 'styleFn'],
      outputs: ['valueChange'],
    },
  ],
  host: { 'data-slot': 'table-of-contents', '[class]': 'computedClass()' },
})
class TableOfContents {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(tableOfContentsClassName, this.userClass()))
}

@Directive({
  selector: '[uiTableOfContentsList]',
  hostDirectives: [{ directive: TableOfContentsListPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'table-of-contents-list', '[class]': 'computedClass()' },
})
class TableOfContentsList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(tableOfContentsListClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTableOfContentsItem]',
  hostDirectives: [{ directive: TableOfContentsItemPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'table-of-contents-item', '[class]': 'computedClass()' },
})
class TableOfContentsItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(tableOfContentsItemClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiTableOfContentsLink]',
  hostDirectives: [
    { directive: TableOfContentsLinkPrimitive, inputs: ['href', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'table-of-contents-item-link', '[class]': 'computedClass()' },
})
class TableOfContentsLink {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() =>
    cn(tableOfContentsLinkClassName, this.userClass()),
  )
}

export { TableOfContents, TableOfContentsList, TableOfContentsItem, TableOfContentsLink }
