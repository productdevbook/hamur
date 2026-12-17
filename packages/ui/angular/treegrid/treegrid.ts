import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  TreegridBody as TreegridBodyPrimitive,
  TreegridCaption as TreegridCaptionPrimitive,
  TreegridCell as TreegridCellPrimitive,
  TreegridCheckboxIndicator as TreegridCheckboxIndicatorPrimitive,
  TreegridColumnHeader as TreegridColumnHeaderPrimitive,
  TreegridEmpty as TreegridEmptyPrimitive,
  TreegridFooter as TreegridFooterPrimitive,
  TreegridHeader as TreegridHeaderPrimitive,
  TreegridRoot as TreegridRootPrimitive,
  TreegridRow as TreegridRowPrimitive,
  TreegridRowCheckbox as TreegridRowCheckboxPrimitive,
  TreegridRowHeader as TreegridRowHeaderPrimitive,
  TreegridRowToggle as TreegridRowTogglePrimitive,
  TreegridSelectAllCheckbox as TreegridSelectAllCheckboxPrimitive,
  TreegridSortIndicator as TreegridSortIndicatorPrimitive,
  TreegridSortTrigger as TreegridSortTriggerPrimitive,
} from '@hamur/ui-angular/treegrid'
import {
  treegridBodyClassName,
  treegridCaptionClassName,
  treegridCellClassName,
  treegridCheckboxCheckClassName,
  treegridCheckboxClassName,
  treegridCheckboxIndicatorClassName,
  treegridCheckboxMinusClassName,
  treegridClassName,
  treegridColumnHeaderClassName,
  treegridEmptyClassName,
  treegridFooterClassName,
  treegridHeaderClassName,
  treegridRowClassName,
  treegridRowHeaderClassName,
  treegridRowToggleClassName,
  treegridSortAscendingClassName,
  treegridSortDescendingClassName,
  treegridSortIndicatorClassName,
  treegridSortTriggerClassName,
  treegridSortUnsortedClassName,
} from '../../styles/treegrid.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ClassValue = Parameters<typeof cn>[number]

/** `<table uiTreegrid>` */
@Directive({
  selector: '[uiTreegrid]',
  exportAs: 'uiTreegrid',
  hostDirectives: [
    {
      directive: TreegridRootPrimitive,
      inputs: [
        'items',
        'expanded',
        'defaultExpanded',
        'expandOnPress',
        'value',
        'defaultValue',
        'selectable',
        'multiple',
        'selectOnPress',
        'disallowEmptySelection',
        'cascade',
        'cascadeValue',
        'sort',
        'defaultSort',
        'virtualized',
        'columnCount',
        'disabled',
        'labels',
        'getItemChildren',
        'itemToStringLabel',
        'itemToStringValue',
        'isItemEqualToValue',
        'isItemDisabled',
        'isItemSelectable',
        'loadChildren',
        'className',
        'styleFn',
      ],
      outputs: [
        'expandedChange',
        'valueChange',
        'sortChange',
        'rowHighlighted',
        'loadChildrenError',
      ],
    },
  ],
  host: { 'data-slot': 'treegrid', '[class]': 'computedClass()' },
})
class Treegrid {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treegridClassName, this.userClass()))
  readonly rows = inject(TreegridRootPrimitive).rows
}

/** `<caption uiTreegridCaption>` */
@Directive({
  selector: '[uiTreegridCaption]',
  hostDirectives: [
    {
      directive: TreegridCaptionPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-caption', '[class]': 'computedClass()' },
})
class TreegridCaption {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treegridCaptionClassName, this.userClass()))
}

/** `<thead uiTreegridHeader>` */
@Directive({
  selector: '[uiTreegridHeader]',
  hostDirectives: [
    {
      directive: TreegridHeaderPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-header', '[class]': 'computedClass()' },
})
class TreegridHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treegridHeaderClassName, this.userClass()))
}

/** `<tfoot uiTreegridFooter>` */
@Directive({
  selector: '[uiTreegridFooter]',
  hostDirectives: [
    {
      directive: TreegridFooterPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-footer', '[class]': 'computedClass()' },
})
class TreegridFooter {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treegridFooterClassName, this.userClass()))
}

/** `<tr uiTreegridRow>` */
@Directive({
  selector: '[uiTreegridRow]',
  hostDirectives: [
    {
      directive: TreegridRowPrimitive,
      inputs: ['row', 'label', 'index', 'onAction', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-row', '[class]': 'computedClass()' },
})
class TreegridRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treegridRowClassName, this.userClass()))
}

/** `<th uiTreegridColumnHeader>` */
@Directive({
  selector: '[uiTreegridColumnHeader]',
  hostDirectives: [
    {
      directive: TreegridColumnHeaderPrimitive,
      inputs: ['columnIndex', 'column', 'label', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-column-header', '[class]': 'computedClass()' },
})
class TreegridColumnHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(treegridColumnHeaderClassName, this.userClass()),
  )
}

/** `<th uiTreegridRowHeader>` */
@Directive({
  selector: '[uiTreegridRowHeader]',
  hostDirectives: [
    {
      directive: TreegridRowHeaderPrimitive,
      inputs: ['columnIndex', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-row-header', '[class]': 'computedClass()' },
})
class TreegridRowHeader {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(treegridRowHeaderClassName, this.userClass()),
  )
}

/** `<td uiTreegridCell>` */
@Directive({
  selector: '[uiTreegridCell]',
  hostDirectives: [
    {
      directive: TreegridCellPrimitive,
      inputs: ['columnIndex', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-cell', '[class]': 'computedClass()' },
})
class TreegridCell {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treegridCellClassName, this.userClass()))
}

/** `<tr uiTreegridEmpty>` */
@Directive({
  selector: '[uiTreegridEmpty]',
  hostDirectives: [
    {
      directive: TreegridEmptyPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-empty', '[class]': 'computedClass()' },
})
class TreegridEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treegridEmptyClassName, this.userClass()))
}

/** `<tbody uiTreegridBody>` */
@Directive({
  selector: '[uiTreegridBody]',
  exportAs: 'uiTreegridBody',
  hostDirectives: [
    {
      directive: TreegridBodyPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-body', '[class]': 'computedClass()' },
})
class TreegridBody {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treegridBodyClassName, this.userClass()))
  readonly rows = inject(TreegridBodyPrimitive).rows
}

/** `<span uiTreegridRowToggle>`, with its default content unless it has content of its own. */
@Component({
  selector: '[uiTreegridRowToggle]',
  hostDirectives: [
    {
      directive: TreegridRowTogglePrimitive,
      inputs: ['keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-row-toggle', '[class]': 'computedClass()' },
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
class TreegridRowToggle {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(treegridRowToggleClassName, this.userClass()),
  )
}

/** `<span uiTreegridCheckboxIndicator>`, with its default content unless it has content of its own. */
@Component({
  selector: '[uiTreegridCheckboxIndicator]',
  hostDirectives: [
    {
      directive: TreegridCheckboxIndicatorPrimitive,
      inputs: ['keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-checkbox-indicator', '[class]': 'computedClass()' },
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
        [attr.class]="minusClassName"
      >
        <path d="M5 12h14" />
      </svg>
    </ng-content>
  `,
})
class TreegridCheckboxIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly checkClassName = treegridCheckboxCheckClassName
  protected readonly minusClassName = treegridCheckboxMinusClassName
  protected readonly computedClass = computed(() =>
    cn(treegridCheckboxIndicatorClassName, this.userClass()),
  )
}

/** `<span uiTreegridSortIndicator>`, with its default content unless it has content of its own. */
@Component({
  selector: '[uiTreegridSortIndicator]',
  hostDirectives: [
    {
      directive: TreegridSortIndicatorPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-sort-indicator', '[class]': 'computedClass()' },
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
        [attr.class]="unsortedClassName"
      >
        <path d="m7 15 5 5 5-5" />
        <path d="m7 9 5-5 5 5" />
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
        [attr.class]="ascendingClassName"
      >
        <path d="m5 12 7-7 7 7" />
        <path d="M12 19V5" />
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
        [attr.class]="descendingClassName"
      >
        <path d="M12 5v14" />
        <path d="m19 12-7 7-7-7" />
      </svg>
    </ng-content>
  `,
})
class TreegridSortIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly unsortedClassName = treegridSortUnsortedClassName
  protected readonly ascendingClassName = treegridSortAscendingClassName
  protected readonly descendingClassName = treegridSortDescendingClassName
  protected readonly computedClass = computed(() =>
    cn(treegridSortIndicatorClassName, this.userClass()),
  )
}

/** `<span uiTreegridRowCheckbox>`, with its default content unless it has content of its own. */
@Component({
  selector: '[uiTreegridRowCheckbox]',
  imports: [TreegridCheckboxIndicator],
  hostDirectives: [
    {
      directive: TreegridRowCheckboxPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-row-checkbox', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <span uiTreegridCheckboxIndicator></span>
    </ng-content>
  `,
})
class TreegridRowCheckbox {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treegridCheckboxClassName, this.userClass()))
}

/** `<span uiTreegridSelectAllCheckbox>`, with its default content unless it has content of its own. */
@Component({
  selector: '[uiTreegridSelectAllCheckbox]',
  imports: [TreegridCheckboxIndicator],
  hostDirectives: [
    {
      directive: TreegridSelectAllCheckboxPrimitive,
      inputs: ['disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-select-all-checkbox', '[class]': 'computedClass()' },
  template: `
    <ng-content>
      <span uiTreegridCheckboxIndicator></span>
    </ng-content>
  `,
})
class TreegridSelectAllCheckbox {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(treegridCheckboxClassName, this.userClass()))
}

/** `<button uiTreegridSortTrigger>`, with its default content unless it has content of its own. */
@Component({
  selector: '[uiTreegridSortTrigger]',
  imports: [TreegridSortIndicator],
  hostDirectives: [
    {
      directive: TreegridSortTriggerPrimitive,
      inputs: ['firstDirection', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'treegrid-sort-trigger', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    <span uiTreegridSortIndicator></span>
  `,
})
class TreegridSortTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: 'ghost', size: 'sm' }),
      treegridSortTriggerClassName,
      this.userClass(),
    ),
  )
}

export {
  Treegrid,
  TreegridBody,
  TreegridCaption,
  TreegridCell,
  TreegridCheckboxIndicator,
  TreegridColumnHeader,
  TreegridEmpty,
  TreegridFooter,
  TreegridHeader,
  TreegridRow,
  TreegridRowCheckbox,
  TreegridRowHeader,
  TreegridRowToggle,
  TreegridSelectAllCheckbox,
  TreegridSortIndicator,
  TreegridSortTrigger,
}
