import { Component, Directive, computed, input } from '@angular/core'
import {
  ListboxEmpty as ListboxEmptyPrimitive,
  ListboxGroup as ListboxGroupPrimitive,
  ListboxGroupLabel as ListboxGroupLabelPrimitive,
  ListboxItem as ListboxItemPrimitive,
  ListboxItemIndicator as ListboxItemIndicatorPrimitive,
  ListboxItemText as ListboxItemTextPrimitive,
  ListboxRoot as ListboxRootPrimitive,
  ListboxSeparator as ListboxSeparatorPrimitive,
} from '@hamur/ui-angular/listbox'
import {
  listboxClassName,
  listboxEmptyClassName,
  listboxGroupClassName,
  listboxGroupLabelClassName,
  listboxItemClassName,
  listboxItemIndicatorCheckClassName,
  listboxItemIndicatorClassName,
  listboxItemTextClassName,
  listboxSeparatorClassName,
} from '../../styles/listbox.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part (docs/design/log/listbox.md), over
// `@hamur/ui-angular/listbox` with every input and output passed through.

/** `<div uiListbox aria-label="Fruit">` around the `uiListboxItem`s. */
@Directive({
  selector: '[uiListbox]',
  hostDirectives: [
    {
      directive: ListboxRootPrimitive,
      inputs: [
        'id',
        'value',
        'defaultValue',
        'multiple',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'orientation',
        'loopFocus',
        'isItemEqualToValue',
        'itemToStringValue',
        'inputRef',
        'disallowEmptySelection',
        'highlightedValue',
        'items',
        'virtualized',
        'itemToStringLabel',
        'isItemDisabled',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'highlightChange', 'itemHighlighted'],
    },
  ],
  host: { 'data-slot': 'listbox', '[class]': 'computedClass()' },
})
class Listbox {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(listboxClassName, this.userClass()))
}

/** `<div uiListboxItem value="apple">` around an optional `uiListboxItemText` and `uiListboxItemIndicator`. */
@Directive({
  selector: '[uiListboxItem]',
  hostDirectives: [
    {
      directive: ListboxItemPrimitive,
      inputs: ['value', 'label', 'disabled', 'index', 'count', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'listbox-item', '[class]': 'computedClass()' },
})
class ListboxItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(listboxItemClassName, this.userClass()))
}

/** `<span uiListboxItemText>`: the option's text. */
@Directive({
  selector: '[uiListboxItemText]',
  hostDirectives: [{ directive: ListboxItemTextPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'listbox-item-text', '[class]': 'computedClass()' },
})
class ListboxItemText {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(listboxItemTextClassName, this.userClass()))
}

/**
 * `<span uiListboxItemIndicator>`: lucide's Check, unless it has content; in a `multiple` listbox a
 * checkbox's box.
 */
@Component({
  selector: '[uiListboxItemIndicator]',
  hostDirectives: [
    {
      directive: ListboxItemIndicatorPrimitive,
      inputs: ['keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'listbox-item-indicator', '[class]': 'computedClass()' },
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
class ListboxItemIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly checkClassName = listboxItemIndicatorCheckClassName
  protected readonly computedClass = computed(() =>
    cn(listboxItemIndicatorClassName, this.userClass()),
  )
}

/** `<div uiListboxGroup>` around a `uiListboxGroupLabel` and its items. */
@Directive({
  selector: '[uiListboxGroup]',
  hostDirectives: [{ directive: ListboxGroupPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'listbox-group', '[class]': 'computedClass()' },
})
class ListboxGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(listboxGroupClassName, this.userClass()))
}

/** `<div uiListboxGroupLabel>`: names its group. */
@Directive({
  selector: '[uiListboxGroupLabel]',
  hostDirectives: [
    { directive: ListboxGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'listbox-group-label', '[class]': 'computedClass()' },
})
class ListboxGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(listboxGroupLabelClassName, this.userClass()),
  )
}

/** `<div uiListboxSeparator>` between groups. */
@Directive({
  selector: '[uiListboxSeparator]',
  hostDirectives: [
    { directive: ListboxSeparatorPrimitive, inputs: ['orientation', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'listbox-separator', '[class]': 'computedClass()' },
})
class ListboxSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(listboxSeparatorClassName, this.userClass()))
}

/** `<div uiListboxEmpty>`: shown while the listbox has no items. */
@Directive({
  selector: '[uiListboxEmpty]',
  hostDirectives: [{ directive: ListboxEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'listbox-empty', '[class]': 'computedClass()' },
})
class ListboxEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(listboxEmptyClassName, this.userClass()))
}

export {
  Listbox,
  ListboxEmpty,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
  ListboxSeparator,
}
