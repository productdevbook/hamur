import { Component, Directive, computed, input } from '@angular/core'
import {
  tableBodyClassName,
  tableCaptionClassName,
  tableCellClassName,
  tableClassName,
  tableContainerClassName,
  tableFooterClassName,
  tableHeadClassName,
  tableHeaderClassName,
  tableRowClassName,
} from '../../styles/table.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

/**
 * `<div uiTable>`: a directive cannot wrap its host, so the host is the scrolling container and
 * the `<table>` is this component's, with the content projected into it. `class` reaches the
 * table; other attributes stay on the container.
 */
@Component({
  selector: '[uiTable]',
  host: { 'data-slot': 'table-container', '[attr.class]': 'containerClassName' },
  template: `<table data-slot="table" [class]="computedClass()">
    <ng-content />
  </table>`,
})
class Table {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly containerClassName = tableContainerClassName
  protected readonly computedClass = computed(() => cn(tableClassName, this.userClass()))
}

@Directive({
  selector: '[uiTableHeader]',
  host: { 'data-slot': 'table-header', '[class]': 'computedClass()' },
})
class TableHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableHeaderClassName, this.userClass()))
}

@Directive({
  selector: '[uiTableBody]',
  host: { 'data-slot': 'table-body', '[class]': 'computedClass()' },
})
class TableBody {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableBodyClassName, this.userClass()))
}

@Directive({
  selector: '[uiTableFooter]',
  host: { 'data-slot': 'table-footer', '[class]': 'computedClass()' },
})
class TableFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableFooterClassName, this.userClass()))
}

@Directive({
  selector: '[uiTableRow]',
  host: { 'data-slot': 'table-row', '[class]': 'computedClass()' },
})
class TableRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableRowClassName, this.userClass()))
}

@Directive({
  selector: '[uiTableHead]',
  host: { 'data-slot': 'table-head', '[class]': 'computedClass()' },
})
class TableHead {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableHeadClassName, this.userClass()))
}

@Directive({
  selector: '[uiTableCell]',
  host: { 'data-slot': 'table-cell', '[class]': 'computedClass()' },
})
class TableCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableCellClassName, this.userClass()))
}

@Directive({
  selector: '[uiTableCaption]',
  host: { 'data-slot': 'table-caption', '[class]': 'computedClass()' },
})
class TableCaption {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(tableCaptionClassName, this.userClass()))
}

export { Table, TableHeader, TableBody, TableFooter, TableHead, TableRow, TableCell, TableCaption }
