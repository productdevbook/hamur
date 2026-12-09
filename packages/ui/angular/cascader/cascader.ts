import { Component, Directive, computed, inject, input } from '@angular/core'
import { PopoverPositioner, provideDefaultInputs } from '@hamur/ui-angular/popover'
import {
  CascaderArrow as CascaderArrowPrimitive,
  CascaderBackdrop as CascaderBackdropPrimitive,
  CascaderClear as CascaderClearPrimitive,
  CascaderColumn as CascaderColumnPrimitive,
  CascaderColumns as CascaderColumnsPrimitive,
  CascaderEmpty as CascaderEmptyPrimitive,
  CascaderIcon as CascaderIconPrimitive,
  CascaderInput as CascaderInputPrimitive,
  CascaderItem as CascaderItemPrimitive,
  CascaderItemIcon as CascaderItemIconPrimitive,
  CascaderItemIndicator as CascaderItemIndicatorPrimitive,
  CascaderItemText as CascaderItemTextPrimitive,
  CascaderLabel as CascaderLabelPrimitive,
  CascaderPopup as CascaderPopupPrimitive,
  CascaderPortal as CascaderPortalPrimitive,
  CascaderPositioner as CascaderPositionerPrimitive,
  CascaderRoot as CascaderRootPrimitive,
  CascaderStatus as CascaderStatusPrimitive,
  CascaderTrigger as CascaderTriggerPrimitive,
  CascaderValue as CascaderValuePrimitive,
} from '@hamur/ui-angular/cascader'
import type { VariantProps } from 'class-variance-authority'
import {
  cascaderArrowClassName,
  cascaderBackdropClassName,
  cascaderClearClassName,
  cascaderColumnClassName,
  cascaderColumnsClassName,
  cascaderEmptyClassName,
  cascaderIconClassName,
  cascaderInputClassName,
  cascaderItemClassName,
  cascaderItemIconClassName,
  cascaderItemIndicatorCheckClassName,
  cascaderItemIndicatorClassName,
  cascaderItemIndicatorMixedClassName,
  cascaderItemTextClassName,
  cascaderLabelClassName,
  cascaderPopupClassName,
  cascaderPositionerClassName,
  cascaderStatusClassName,
  cascaderTriggerClassName,
  cascaderValueClassName,
} from '../../styles/cascader.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (BN-331, question 10), over
// `@hamur/ui-angular/cascader` with every input and output passed through. The popup is
// written as `<ng-template uiCascaderPortal>` > `uiCascaderPositioner` > `uiCascaderPopup`, or the
// Columns stand alone inline.

/** On an `ng-container`, as `Cascader.Root` has no element: `<ng-container uiCascader>`. */
@Directive({
  selector: '[uiCascader]',
  hostDirectives: [
    {
      directive: CascaderRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'modal',
        'actionsRef',
        'id',
        'items',
        'getItemChildren',
        'value',
        'defaultValue',
        'multiple',
        'cascade',
        'cascadeValue',
        'disallowEmptySelection',
        'allowParentSelection',
        'isItemSelectable',
        'isItemDisabled',
        'itemToStringLabel',
        'itemToStringValue',
        'isItemEqualToValue',
        'loadChildren',
        'highlightedValue',
        'onItemHighlighted',
        'expandOnHover',
        'expandDelay',
        'loopFocus',
        'separator',
        'inputValue',
        'defaultInputValue',
        'filter',
        'filteredItems',
        'virtualized',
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
        'loadChildrenError',
        'highlightChange',
        'inputValueChange',
        'openChange',
        'openChangeComplete',
      ],
    },
  ],
})
class Cascader {}

/** `<div uiCascaderLabel>`: `label`'s text; it names the Trigger, or the Columns inline. */
@Directive({
  selector: '[uiCascaderLabel]',
  hostDirectives: [{ directive: CascaderLabelPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'cascader-label', '[class]': 'computedClass()' },
})
class CascaderLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderLabelClassName, this.userClass()))
}

/** `<span uiCascaderIcon>`: lucide's Chevron Down unless it has content. */
@Component({
  selector: '[uiCascaderIcon]',
  hostDirectives: [{ directive: CascaderIconPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'cascader-icon', '[class]': 'computedClass()' },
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
class CascaderIcon {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderIconClassName, this.userClass()))
}

/** `<button uiCascaderTrigger size="sm">`: `select`'s trigger, its content, then the icon. */
@Component({
  selector: '[uiCascaderTrigger]',
  imports: [CascaderIcon],
  hostDirectives: [
    {
      directive: CascaderTriggerPrimitive,
      inputs: ['disabled', 'nativeButton', 'id', 'className', 'styleFn'],
    },
  ],
  host: {
    'data-slot': 'cascader-trigger',
    '[attr.data-size]': 'size()',
    '[class]': 'computedClass()',
  },
  template: `
    <ng-content />
    <span uiCascaderIcon></span>
  `,
})
class CascaderTrigger {
  readonly size = input<'sm' | 'default'>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderTriggerClassName, this.userClass()))
}

/** `<span uiCascaderValue placeholder="Choose a city">`: the path of the value. */
@Directive({
  selector: '[uiCascaderValue]',
  hostDirectives: [
    {
      directive: CascaderValuePrimitive,
      inputs: ['id', 'placeholder', 'children', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'cascader-value', '[class]': 'computedClass()' },
})
class CascaderValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderValueClassName, this.userClass()))
}

/**
 * `<button uiCascaderClear>`: a ghost icon button with lucide's X unless it has content, named
 * "Clear" as Base UI names it without content (an `aria-label` written on it wins).
 */
@Component({
  selector: '[uiCascaderClear]',
  hostDirectives: [
    { directive: CascaderClearPrimitive, inputs: ['nativeButton', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'cascader-clear', 'aria-label': 'Clear', '[class]': 'computedClass()' },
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
class CascaderClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-sm')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      cascaderClearClassName,
      this.userClass(),
    ),
  )
}

/** On an `ng-template`: `<ng-template uiCascaderPortal>`. */
@Directive({
  selector: 'ng-template[uiCascaderPortal]',
  hostDirectives: [
    {
      directive: CascaderPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class CascaderPortal {}

@Directive({
  selector: '[uiCascaderBackdrop]',
  hostDirectives: [{ directive: CascaderBackdropPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'cascader-backdrop', '[class]': 'computedClass()' },
})
class CascaderBackdrop {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderBackdropClassName, this.userClass()))
}

/** `<div uiCascaderPositioner>`: `sideOffset` is 4 unless bound. */
@Directive({
  selector: '[uiCascaderPositioner]',
  hostDirectives: [
    {
      directive: CascaderPositionerPrimitive,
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
  host: { 'data-slot': 'cascader-positioner', '[class]': 'computedClass()' },
})
class CascaderPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(cascaderPositionerClassName, this.userClass()),
  )
}

/** `<div uiCascaderPopup>` inside `uiCascaderPositioner`: `select`'s popup, as wide as its columns. */
@Directive({
  selector: '[uiCascaderPopup]',
  hostDirectives: [
    {
      directive: CascaderPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'cascader-popup', '[class]': 'computedClass()' },
})
class CascaderPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderPopupClassName, this.userClass()))
}

@Directive({
  selector: '[uiCascaderArrow]',
  hostDirectives: [{ directive: CascaderArrowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'cascader-arrow', '[class]': 'computedClass()' },
})
class CascaderArrow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderArrowClassName, this.userClass()))
}

/** `<input uiCascaderInput placeholder="Search">`: searches every level, focus stays in it. */
@Directive({
  selector: '[uiCascaderInput]',
  hostDirectives: [{ directive: CascaderInputPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'cascader-input', '[class]': 'computedClass()' },
})
class CascaderInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderInputClassName, this.userClass()))
}

/**
 * `<div uiCascaderColumns #columns="uiCascaderColumns">` with a `uiCascaderColumn` for each of
 * `columns()`: `@for (column of columns.columns(); track column.parent)`.
 */
@Directive({
  selector: '[uiCascaderColumns]',
  exportAs: 'uiCascaderColumns',
  hostDirectives: [{ directive: CascaderColumnsPrimitive, inputs: ['id', 'className', 'styleFn'] }],
  host: { 'data-slot': 'cascader-columns', '[class]': 'computedClass()' },
})
class CascaderColumns {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  /** The columns of the open path, the first one first; the results alone while searching. */
  readonly columns = inject(CascaderColumnsPrimitive).columns

  protected readonly computedClass = computed(() => cn(cascaderColumnsClassName, this.userClass()))
}

/** `<div uiCascaderColumn [column]="column">` with a `uiCascaderItem` for each of `column.items`. */
@Directive({
  selector: '[uiCascaderColumn]',
  hostDirectives: [
    { directive: CascaderColumnPrimitive, inputs: ['column', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'cascader-column', '[class]': 'computedClass()' },
})
class CascaderColumn {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderColumnClassName, this.userClass()))
}

@Directive({
  selector: '[uiCascaderItem]',
  hostDirectives: [
    { directive: CascaderItemPrimitive, inputs: ['value', 'index', 'id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'cascader-item', '[class]': 'computedClass()' },
})
class CascaderItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderItemClassName, this.userClass()))
}

/** `<span uiCascaderItemText>`: the item's label unless it has content, its path in the results. */
@Directive({
  selector: '[uiCascaderItemText]',
  hostDirectives: [{ directive: CascaderItemTextPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'cascader-item-text', '[class]': 'computedClass()' },
})
class CascaderItemText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderItemTextClassName, this.userClass()))
}

/** `<span uiCascaderItemIndicator>`: lucide's Check while selected or checked, its Minus while mixed. */
@Component({
  selector: '[uiCascaderItemIndicator]',
  hostDirectives: [
    { directive: CascaderItemIndicatorPrimitive, inputs: ['keepMounted', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'cascader-item-indicator', '[class]': 'computedClass()' },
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
class CascaderItemIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly checkClassName = cascaderItemIndicatorCheckClassName
  protected readonly mixedClassName = cascaderItemIndicatorMixedClassName
  protected readonly computedClass = computed(() =>
    cn(cascaderItemIndicatorClassName, this.userClass()),
  )
}

/** `<span uiCascaderItemIcon>`: a parent's lucide Chevron Right unless it has content. */
@Component({
  selector: '[uiCascaderItemIcon]',
  hostDirectives: [{ directive: CascaderItemIconPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'cascader-item-icon', '[class]': 'computedClass()' },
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
class CascaderItemIcon {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderItemIconClassName, this.userClass()))
}

@Directive({
  selector: '[uiCascaderEmpty]',
  hostDirectives: [{ directive: CascaderEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'cascader-empty', '[class]': 'computedClass()' },
})
class CascaderEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderEmptyClassName, this.userClass()))
}

@Directive({
  selector: '[uiCascaderStatus]',
  hostDirectives: [{ directive: CascaderStatusPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'cascader-status', '[class]': 'computedClass()' },
})
class CascaderStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(cascaderStatusClassName, this.userClass()))
}

export {
  Cascader,
  CascaderArrow,
  CascaderBackdrop,
  CascaderClear,
  CascaderColumn,
  CascaderColumns,
  CascaderEmpty,
  CascaderIcon,
  CascaderInput,
  CascaderItem,
  CascaderItemIcon,
  CascaderItemIndicator,
  CascaderItemText,
  CascaderLabel,
  CascaderPopup,
  CascaderPortal,
  CascaderPositioner,
  CascaderStatus,
  CascaderTrigger,
  CascaderValue,
}
