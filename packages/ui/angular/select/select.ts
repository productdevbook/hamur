import { Component, Directive, computed, inject, input } from '@angular/core'
import {
  SelectGroup as SelectGroupPrimitive,
  SelectGroupLabel as SelectGroupLabelPrimitive,
  SelectLabel as SelectLabelPrimitive,
  SelectIcon as SelectIconPrimitive,
  SelectItem as SelectItemPrimitive,
  SelectItemIndicator as SelectItemIndicatorPrimitive,
  SelectItemText as SelectItemTextPrimitive,
  SelectList as SelectListPrimitive,
  SelectPopup as SelectPopupPrimitive,
  SelectPositioner as SelectPositionerPrimitive,
  SelectRoot as SelectRootPrimitive,
  SelectScrollDownArrow as SelectScrollDownArrowPrimitive,
  SelectScrollUpArrow as SelectScrollUpArrowPrimitive,
  SelectSeparator as SelectSeparatorPrimitive,
  SelectTrigger as SelectTriggerPrimitive,
  SelectValue as SelectValuePrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/select'
import {
  selectContentClassName,
  selectContentPositionerClassName,
  selectGroupClassName,
  selectIconClassName,
  selectItemClassName,
  selectItemIndicatorClassName,
  selectItemTextClassName,
  selectLabelClassName,
  selectTriggerLabelClassName,
  selectScrollDownButtonClassName,
  selectScrollUpButtonClassName,
  selectSeparatorClassName,
  selectTriggerClassName,
  selectTriggerIconClassName,
  selectValueClassName,
} from '../../styles/select.ts'
import { cn } from '../../styles/utils.ts'

type PositionerProps = {
  [
    K in
      | 'anchor'
      | 'positionMethod'
      | 'collisionBoundary'
      | 'collisionPadding'
      | 'sticky'
      | 'arrowPadding'
      | 'disableAnchorTracking'
      | 'collisionAvoidance'
  ]?: ReturnType<SelectPositionerPrimitive[K]>
}

type ClassValue = Parameters<typeof cn>[number]

/** On an `ng-container`, as `Select.Root` has no element: `<ng-container uiSelect [items]="items">`. */
@Directive({
  selector: '[uiSelect]',
  hostDirectives: [
    {
      directive: SelectRootPrimitive,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'name',
        'form',
        'autoComplete',
        'disabled',
        'readOnly',
        'required',
        'modal',
        'open',
        'defaultOpen',
        'multiple',
        'highlightItemOnHover',
        'actionsRef',
        'inputRef',
        'items',
        'itemToStringLabel',
        'itemToStringValue',
        'isItemEqualToValue',
        'valueChangeAction',
        'onActionError',
        'isItemDisabled',
      ],
      outputs: ['valueChange', 'openChange', 'openChangeComplete'],
    },
  ],
})
class Select {}

@Directive({
  selector: '[uiSelectGroup]',
  hostDirectives: [{ directive: SelectGroupPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'select-group', '[class]': 'computedClass()' },
})
class SelectGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(selectGroupClassName, this.userClass()))
}

/** `<span uiSelectValue placeholder="Pick a fruit">`. */
@Directive({
  selector: '[uiSelectValue]',
  hostDirectives: [
    {
      directive: SelectValuePrimitive,
      inputs: ['children', 'placeholder', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'select-value', '[class]': 'computedClass()' },
})
class SelectValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(selectValueClassName, this.userClass()))
}

/** `<button uiSelectTrigger size="sm">`: its content, then lucide's chevron as the Base UI icon. */
@Component({
  selector: '[uiSelectTrigger]',
  imports: [SelectIconPrimitive],
  hostDirectives: [
    {
      directive: SelectTriggerPrimitive,
      inputs: ['id', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: {
    'data-slot': 'select-trigger',
    '[attr.data-size]': 'size()',
    '[class]': 'computedClass()',
  },
  template: `
    <ng-content />
    <svg
      hamurSelectIcon
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
      [class]="iconClassName"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  `,
})
class SelectTrigger {
  readonly size = input<'sm' | 'default'>('default')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = selectTriggerIconClassName
  protected readonly computedClass = computed(() => cn(selectTriggerClassName, this.userClass()))
}

/** `<div uiSelectScrollUpButton>`: the Base UI scroll arrow with lucide's chevron. */
@Component({
  selector: '[uiSelectScrollUpButton]',
  hostDirectives: [
    { directive: SelectScrollUpArrowPrimitive, inputs: ['keepMounted', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'select-scroll-up-button', '[class]': 'computedClass()' },
  template: `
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
      <path d="m18 15-6-6-6 6" />
    </svg>
  `,
})
class SelectScrollUpButton {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(selectScrollUpButtonClassName, this.userClass()),
  )
}

/** `<div uiSelectScrollDownButton>`: the Base UI scroll arrow with lucide's chevron. */
@Component({
  selector: '[uiSelectScrollDownButton]',
  hostDirectives: [
    { directive: SelectScrollDownArrowPrimitive, inputs: ['keepMounted', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'select-scroll-down-button', '[class]': 'computedClass()' },
  template: `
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
  `,
})
class SelectScrollDownButton {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(selectScrollDownButtonClassName, this.userClass()),
  )
}

/**
 * `<div uiSelectContent>` inside `<ng-template hamurSelectPortal>` (the Base UI portal, which
 * React's `SelectContent` renders itself): the host is the Base UI positioner, and the template
 * renders the popup (`data-slot="select-content"`, where `class` goes) with the scroll buttons
 * around the list that holds the content. The positioner inputs are Base UI's, with React's
 * `sideOffset` of 4 as their default (`provideDefaultInputs`); a bound input wins.
 */
@Component({
  selector: '[uiSelectContent]',
  imports: [
    SelectListPrimitive,
    SelectPopupPrimitive,
    SelectScrollDownButton,
    SelectScrollUpButton,
  ],
  hostDirectives: [
    {
      directive: SelectPositionerPrimitive,
      inputs: ['side', 'sideOffset', 'align', 'alignOffset', 'alignItemWithTrigger'],
    },
  ],
  providers: [
    provideDefaultInputs(SelectPositionerPrimitive, {
      positionerProps: () => SelectContent,
      sideOffset: 4,
    }),
  ],
  host: { '[class]': 'positionerClassName' },
  template: `
    <div
      hamurSelectPopup
      data-slot="select-content"
      [attr.data-align-trigger]="positioner.alignItemWithTrigger()"
      [class]="computedClass()"
    >
      <div uiSelectScrollUpButton></div>
      <div hamurSelectList><ng-content /></div>
      <div uiSelectScrollDownButton></div>
    </div>
  `,
})
class SelectContent {
  readonly positionerProps = input<PositionerProps>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly positioner = inject(SelectPositionerPrimitive)
  protected readonly positionerClassName = selectContentPositionerClassName
  protected readonly computedClass = computed(() => cn(selectContentClassName, this.userClass()))
}

@Directive({
  selector: '[uiSelectLabel]',
  hostDirectives: [
    { directive: SelectGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'select-label', '[class]': 'computedClass()' },
})
class SelectLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(selectLabelClassName, this.userClass()))
}

@Directive({
  selector: '[uiSelectTriggerLabel]',
  hostDirectives: [{ directive: SelectLabelPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'select-trigger-label', '[class]': 'computedClass()' },
})
class SelectTriggerLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(selectTriggerLabelClassName, this.userClass()),
  )
}

/**
 * `<div uiSelectItem value="apple">Apple</div>`: the content goes into the Base UI item text, and
 * lucide's check into its indicator. Keep the text next to the tags: typeahead matches the text
 * as written (`@hamur/ui-angular` README).
 */
@Component({
  selector: '[uiSelectItem]',
  imports: [SelectItemIndicatorPrimitive, SelectItemTextPrimitive],
  hostDirectives: [
    {
      directive: SelectItemPrimitive,
      inputs: ['value', 'label', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'select-item', '[class]': 'computedClass()' },
  template: `<div hamurSelectItemText [class]="itemTextClassName"><ng-content /></div>
    <span hamurSelectItemIndicator [class]="indicatorClassName"
      ><svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
        aria-hidden="true"
        [class]="iconClassName"
      >
        <path d="M20 6 9 17l-5-5" /></svg
    ></span>`,
})
class SelectItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly itemTextClassName = selectItemTextClassName
  protected readonly indicatorClassName = selectItemIndicatorClassName
  protected readonly iconClassName = selectIconClassName
  protected readonly computedClass = computed(() => cn(selectItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiSelectSeparator]',
  hostDirectives: [
    { directive: SelectSeparatorPrimitive, inputs: ['orientation', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'select-separator', '[class]': 'computedClass()' },
})
class SelectSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(selectSeparatorClassName, this.userClass()))
}

export {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTriggerLabel,
  SelectScrollDownButton,
  SelectScrollUpButton,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
}
