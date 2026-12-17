import { Component, Directive, computed, input } from '@angular/core'
import {
  AutocompleteRoot as AutocompleteRootPrimitive,
  AutocompleteValue as AutocompleteValuePrimitive,
  ComboboxArrow as ComboboxArrowPrimitive,
  ComboboxBackdrop as ComboboxBackdropPrimitive,
  ComboboxClear as ComboboxClearPrimitive,
  ComboboxCollection as ComboboxCollectionPrimitive,
  ComboboxEmpty as ComboboxEmptyPrimitive,
  ComboboxGroup as ComboboxGroupPrimitive,
  ComboboxGroupLabel as ComboboxGroupLabelPrimitive,
  ComboboxIcon as ComboboxIconPrimitive,
  ComboboxInput as ComboboxInputPrimitive,
  ComboboxInputGroup as ComboboxInputGroupPrimitive,
  ComboboxItem as ComboboxItemPrimitive,
  ComboboxList as ComboboxListPrimitive,
  ComboboxPopup as ComboboxPopupPrimitive,
  ComboboxPortal as ComboboxPortalPrimitive,
  ComboboxPositioner as ComboboxPositionerPrimitive,
  ComboboxRow as ComboboxRowPrimitive,
  ComboboxSeparator as ComboboxSeparatorPrimitive,
  ComboboxStatus as ComboboxStatusPrimitive,
  ComboboxTrigger as ComboboxTriggerPrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/autocomplete'
import type { VariantProps } from 'class-variance-authority'
import {
  autocompleteArrowClassName,
  autocompleteBackdropClassName,
  autocompleteClearClassName,
  autocompleteClearLabelClassName,
  autocompleteEmptyClassName,
  autocompleteGroupLabelClassName,
  autocompleteIconClassName,
  autocompleteInputClassName,
  autocompleteInputGroupClassName,
  autocompleteItemClassName,
  autocompleteListClassName,
  autocompletePopupClassName,
  autocompletePositionerClassName,
  autocompleteRowClassName,
  autocompleteSeparatorClassName,
  autocompleteStatusClassName,
  autocompleteTriggerClassName,
  autocompleteTriggerLabelClassName,
} from '../../styles/autocomplete.ts'
import { cn } from '../../styles/utils.ts'
import { buttonVariants } from '../button/button.ts'

type ButtonVariants = VariantProps<typeof buttonVariants>
type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part, over `@hamur/ui-angular/autocomplete` with every input and
// output passed through.

/** On an `ng-container`, as `Autocomplete.Root` has no element: `<ng-container uiAutocomplete>`. */
@Directive({
  selector: '[uiAutocomplete]',
  hostDirectives: [
    {
      directive: AutocompleteRootPrimitive,
      inputs: [
        'open',
        'defaultOpen',
        'actionsRef',
        'items',
        'filteredItems',
        'filter',
        'locale',
        'limit',
        'highlightItemOnHover',
        'loopFocus',
        'inline',
        'modal',
        'grid',
        'virtualized',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'id',
        'value',
        'defaultValue',
        'mode',
        'autoHighlight',
        'keepHighlight',
        'openOnInputClick',
        'submitOnItemClick',
        'inputRef',
        'isItemDisabled',
        'itemToStringValue',
      ],
      outputs: ['openChange', 'openChangeComplete', 'itemHighlighted', 'valueChange'],
    },
  ],
})
class Autocomplete {}

/** The Base UI value renders no element, so it has no `data-slot`. */
@Directive({
  selector: '[uiAutocompleteValue]',
  hostDirectives: [
    {
      directive: AutocompleteValuePrimitive,
      inputs: ['children', 'className', 'styleFn'],
    },
  ],
})
class AutocompleteValue {}

/** `<button uiAutocompleteTrigger>`: lucide's icon unless it has content. */
@Component({
  selector: '[uiAutocompleteTrigger]',
  hostDirectives: [
    {
      directive: ComboboxTriggerPrimitive,
      inputs: ['nativeButton', 'disabled', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-trigger', '[class]': 'computedClass()' },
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
        <path d="m6 9 6 6 6-6" /></svg
      ><span [class]="labelClassName">Show suggestions</span>
    </ng-content>
  `,
})
class AutocompleteTrigger {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly labelClassName = autocompleteTriggerLabelClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      autocompleteTriggerClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiAutocompleteInputGroup]',
  hostDirectives: [
    {
      directive: ComboboxInputGroupPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-input-group', '[class]': 'computedClass()' },
})
class AutocompleteInputGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(autocompleteInputGroupClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAutocompleteInput]',
  hostDirectives: [
    {
      directive: ComboboxInputPrimitive,
      inputs: ['disabled', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-input', '[class]': 'computedClass()' },
})
class AutocompleteInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(autocompleteInputClassName, this.userClass()),
  )
}

@Component({
  selector: '[uiAutocompleteIcon]',
  hostDirectives: [
    {
      directive: ComboboxIconPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-icon', '[class]': 'computedClass()' },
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
class AutocompleteIcon {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(autocompleteIconClassName, this.userClass()))
}

/** `<button uiAutocompleteClear>`: lucide's icon unless it has content. */
@Component({
  selector: '[uiAutocompleteClear]',
  hostDirectives: [
    {
      directive: ComboboxClearPrimitive,
      inputs: ['nativeButton', 'disabled', 'keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-clear', '[class]': 'computedClass()' },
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
        <path d="m6 6 12 12" /></svg
      ><span [class]="labelClassName">Clear</span>
    </ng-content>
  `,
})
class AutocompleteClear {
  readonly variant = input<ButtonVariants['variant']>('ghost')
  readonly size = input<ButtonVariants['size']>('icon-xs')
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly labelClassName = autocompleteClearLabelClassName
  protected readonly computedClass = computed(() =>
    cn(
      buttonVariants({ variant: this.variant(), size: this.size() }),
      autocompleteClearClassName,
      this.userClass(),
    ),
  )
}

@Directive({
  selector: '[uiAutocompleteList]',
  hostDirectives: [
    {
      directive: ComboboxListPrimitive,
      inputs: ['children', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-list', '[class]': 'computedClass()' },
})
class AutocompleteList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(autocompleteListClassName, this.userClass()))
}

@Directive({
  selector: '[uiAutocompleteStatus]',
  hostDirectives: [
    {
      directive: ComboboxStatusPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-status', '[class]': 'computedClass()' },
})
class AutocompleteStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(autocompleteStatusClassName, this.userClass()),
  )
}

/** On an `ng-template`: `<ng-template uiAutocompletePortal>`. */
@Directive({
  selector: 'ng-template[uiAutocompletePortal]',
  hostDirectives: [
    {
      directive: ComboboxPortalPrimitive,
      inputs: ['container', 'keepMounted', 'attrs', 'className', 'styleFn'],
    },
  ],
})
class AutocompletePortal {}

@Directive({
  selector: '[uiAutocompleteBackdrop]',
  hostDirectives: [
    {
      directive: ComboboxBackdropPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-backdrop', '[class]': 'computedClass()' },
})
class AutocompleteBackdrop {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(autocompleteBackdropClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAutocompletePositioner]',
  hostDirectives: [
    {
      directive: ComboboxPositionerPrimitive,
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
  providers: [provideDefaultInputs(ComboboxPositionerPrimitive, { align: 'start', sideOffset: 6 })],
  host: { 'data-slot': 'autocomplete-positioner', '[class]': 'computedClass()' },
})
class AutocompletePositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(autocompletePositionerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAutocompletePopup]',
  hostDirectives: [
    {
      directive: ComboboxPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-popup', '[class]': 'computedClass()' },
})
class AutocompletePopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(autocompletePopupClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAutocompleteArrow]',
  hostDirectives: [
    {
      directive: ComboboxArrowPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-arrow', '[class]': 'computedClass()' },
})
class AutocompleteArrow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(autocompleteArrowClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAutocompleteGroup]',
  hostDirectives: [
    {
      directive: ComboboxGroupPrimitive,
      inputs: ['items', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-group', '[class]': 'computedClass()' },
})
class AutocompleteGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(this.userClass()))
}

@Directive({
  selector: '[uiAutocompleteGroupLabel]',
  hostDirectives: [
    {
      directive: ComboboxGroupLabelPrimitive,
      inputs: ['id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-group-label', '[class]': 'computedClass()' },
})
class AutocompleteGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(autocompleteGroupLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAutocompleteItem]',
  hostDirectives: [
    {
      directive: ComboboxItemPrimitive,
      inputs: ['value', 'disabled', 'nativeButton', 'index', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-item', '[class]': 'computedClass()' },
})
class AutocompleteItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(autocompleteItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiAutocompleteRow]',
  hostDirectives: [
    {
      directive: ComboboxRowPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-row', '[class]': 'computedClass()' },
})
class AutocompleteRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(autocompleteRowClassName, this.userClass()))
}

/**
 * `<ng-template uiAutocompleteCollection let-item>`: the Base UI collection, which renders the template for each
 * filtered item (or each item of the enclosing group). A template has no element, so no `data-slot`.
 */
@Directive({
  selector: 'ng-template[uiAutocompleteCollection]',
  hostDirectives: [ComboboxCollectionPrimitive],
})
class AutocompleteCollection {}

@Directive({
  selector: '[uiAutocompleteEmpty]',
  hostDirectives: [
    {
      directive: ComboboxEmptyPrimitive,
      inputs: ['className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-empty', '[class]': 'computedClass()' },
})
class AutocompleteEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(autocompleteEmptyClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiAutocompleteSeparator]',
  hostDirectives: [
    {
      directive: ComboboxSeparatorPrimitive,
      inputs: ['orientation', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'autocomplete-separator', '[class]': 'computedClass()' },
})
class AutocompleteSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(autocompleteSeparatorClassName, this.userClass()),
  )
}

export {
  Autocomplete,
  AutocompleteArrow,
  AutocompleteBackdrop,
  AutocompleteClear,
  AutocompleteCollection,
  AutocompleteEmpty,
  AutocompleteGroup,
  AutocompleteGroupLabel,
  AutocompleteIcon,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteList,
  AutocompletePopup,
  AutocompletePortal,
  AutocompletePositioner,
  AutocompleteRow,
  AutocompleteSeparator,
  AutocompleteStatus,
  AutocompleteTrigger,
  AutocompleteValue,
}
