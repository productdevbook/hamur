import {
  Component,
  DestroyRef,
  Directive,
  ElementRef,
  booleanAttribute,
  computed,
  inject,
  input,
} from '@angular/core'
import {
  ComboboxChip as ComboboxChipPrimitive,
  ComboboxChipRemove as ComboboxChipRemovePrimitive,
  ComboboxChips as ComboboxChipsPrimitive,
  ComboboxClear as ComboboxClearPrimitive,
  ComboboxCollection as ComboboxCollectionPrimitive,
  ComboboxEmpty as ComboboxEmptyPrimitive,
  ComboboxGroup as ComboboxGroupPrimitive,
  ComboboxGroupLabel as ComboboxGroupLabelPrimitive,
  ComboboxLabel as ComboboxLabelPrimitive,
  ComboboxInput as ComboboxInputPrimitive,
  ComboboxItem as ComboboxItemPrimitive,
  ComboboxItemIndicator as ComboboxItemIndicatorPrimitive,
  ComboboxList as ComboboxListPrimitive,
  ComboboxPopup as ComboboxPopupPrimitive,
  ComboboxPositioner as ComboboxPositionerPrimitive,
  ComboboxRoot as ComboboxRootPrimitive,
  ComboboxRow as ComboboxRowPrimitive,
  ComboboxSeparator as ComboboxSeparatorPrimitive,
  ComboboxStatus as ComboboxStatusPrimitive,
  ComboboxTrigger as ComboboxTriggerPrimitive,
  ComboboxValue as ComboboxValuePrimitive,
  provideDefaultInputs,
} from '@hamur/ui-angular/combobox'
import {
  comboboxChipClassName,
  comboboxChipInputClassName,
  comboboxChipRemoveClassName,
  comboboxChipsClassName,
  comboboxContentClassName,
  comboboxContentPositionerClassName,
  comboboxEmptyClassName,
  comboboxIconClassName,
  comboboxInputClassName,
  comboboxInputTriggerClassName,
  comboboxItemClassName,
  comboboxItemIndicatorClassName,
  comboboxLabelClassName,
  comboboxTriggerLabelClassName,
  comboboxListClassName,
  comboboxSeparatorClassName,
  comboboxTriggerClassName,
  comboboxTriggerIconClassName,
  comboboxStatusClassName,
  comboboxRowClassName,
} from '../../styles/combobox.ts'
import { cn } from '../../styles/utils.ts'
import { Button } from '../button/button.ts'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '../input-group/input-group.ts'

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
  ]?: ReturnType<ComboboxPositionerPrimitive[K]>
}

type ClassValue = Parameters<typeof cn>[number]

/** A `{ current }` holder for the chips element, React's `useRef`. */
interface ComboboxAnchor {
  current: HTMLDivElement | null
}

/**
 * On an `ng-container`, as `Combobox.Root` has no element:
 * `<ng-container uiCombobox [items]="fruits">`.
 */
@Directive({
  selector: '[uiCombobox]',
  hostDirectives: [
    {
      directive: ComboboxRootPrimitive,
      inputs: [
        'name',
        'form',
        'id',
        'required',
        'readOnly',
        'disabled',
        'multiple',
        'value',
        'defaultValue',
        'open',
        'defaultOpen',
        'openOnInputClick',
        'autoHighlight',
        'highlightItemOnHover',
        'loopFocus',
        'inputValue',
        'defaultInputValue',
        'actionsRef',
        'inputRef',
        'grid',
        'items',
        'filteredItems',
        'filter',
        'itemToStringLabel',
        'itemToStringValue',
        'isItemEqualToValue',
        'virtualized',
        'inline',
        'modal',
        'limit',
        'locale',
        'autoComplete',
        'valueChangeAction',
        'onActionError',
        'isItemDisabled',
      ],
      outputs: [
        'valueChange',
        'openChange',
        'openChangeComplete',
        'inputValueChange',
        'itemHighlighted',
      ],
    },
  ],
})
class Combobox {}

/**
 * The Base UI value: bare text on an `ng-container` (`<ng-container uiComboboxValue>`), or inside
 * the element it is on. Base UI's value renders no element, so it has no `data-slot` there.
 */
@Directive({
  selector: '[uiComboboxValue]',
  hostDirectives: [
    {
      directive: ComboboxValuePrimitive,
      inputs: ['children', 'placeholder', 'className', 'styleFn'],
    },
  ],
})
class ComboboxValue {}

/** `<button uiComboboxTrigger>`: its content, then lucide's chevron. */
@Component({
  selector: '[uiComboboxTrigger]',
  hostDirectives: [
    {
      directive: ComboboxTriggerPrimitive,
      inputs: ['id', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'combobox-trigger', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    <svg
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
class ComboboxTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly iconClassName = comboboxTriggerIconClassName
  protected readonly computedClass = computed(() => cn(comboboxTriggerClassName, this.userClass()))
}

/**
 * `<div uiComboboxInput placeholder="Fruit" showClear>`: the Input Group item (the host, where
 * `class` goes, as in React) around the Base UI input as an `InputGroupInput`, and an addon with
 * the trigger and the clear button as `InputGroupButton`s. A directive cannot wrap its host, so
 * the input's `placeholder` and `disabled` are inputs; other attributes stay on the group.
 */
@Component({
  selector: '[uiComboboxInput]',
  imports: [
    ComboboxClearPrimitive,
    ComboboxInputPrimitive,
    ComboboxTriggerPrimitive,
    InputGroupAddon,
    InputGroupButton,
    InputGroupInput,
  ],
  template: `
    <input
      hamurComboboxInput
      uiInputGroupInput
      [disabled]="disabled()"
      [attr.placeholder]="placeholder()"
    />
    <div uiInputGroupAddon [align]="'inline-end'">
      @if (showTrigger()) {
        <button
          hamurComboboxTrigger
          [attr.aria-label]="triggerLabel()"
          uiInputGroupButton
          data-slot="input-group-button"
          [variant]="'ghost'"
          [size]="'icon-xs'"
          [class]="inputTriggerClassName"
          [disabled]="disabled()"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
            aria-hidden="true"
            [class]="triggerIconClassName"
          >
            <path d="m6 9 6 6 6-6" />
          </svg>
        </button>
      }
      @if (showClear()) {
        <button
          hamurComboboxClear
          uiInputGroupButton
          data-slot="combobox-clear"
          aria-label="Clear selection"
          [variant]="'ghost'"
          [size]="'icon-xs'"
          [disabled]="disabled()"
        >
          <svg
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
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      }
    </div>
    <ng-content />
  `,
})
class ComboboxInput extends InputGroup {
  /** `class`, after the combobox's `w-auto`, which comes after the group's classes. */
  override readonly userClass = input<ClassValue, ClassValue>(comboboxInputClassName, {
    alias: 'class',
    transform: (value: ClassValue) => cn(comboboxInputClassName, value),
  })
  readonly placeholder = input<string | undefined>(undefined)
  readonly disabled = input(false, { transform: booleanAttribute })
  readonly triggerLabel = input('Show options')
  readonly showTrigger = input(true, { transform: booleanAttribute })
  readonly showClear = input(false, { transform: booleanAttribute })

  /** The trigger is a ComboboxTrigger styled as an InputGroupButton. */
  protected readonly inputTriggerClassName = cn(
    comboboxTriggerClassName,
    comboboxInputTriggerClassName,
  )
  protected readonly triggerIconClassName = comboboxTriggerIconClassName
  protected readonly iconClassName = comboboxIconClassName
}

/**
 * `<div uiComboboxContent>` inside `<ng-template hamurComboboxPortal>` (the Base UI portal, which
 * React's `ComboboxContent` renders itself): the host is the Base UI positioner, and the template
 * renders the popup (`data-slot="combobox-content"`, where `class` goes) around the content. The
 * positioner inputs are Base UI's, with React's `align` `start` and `sideOffset` 6 as their
 * defaults (`provideDefaultInputs`); a bound input wins.
 */
@Component({
  selector: '[uiComboboxContent]',
  imports: [ComboboxPopupPrimitive],
  hostDirectives: [
    {
      directive: ComboboxPositionerPrimitive,
      inputs: ['side', 'sideOffset', 'align', 'alignOffset', 'anchor'],
    },
  ],
  providers: [
    provideDefaultInputs(ComboboxPositionerPrimitive, {
      positionerProps: () => ComboboxContent,
      align: 'start',
      sideOffset: 6,
    }),
  ],
  host: { '[class]': 'positionerClassName' },
  template: `
    <div
      hamurComboboxPopup
      data-slot="combobox-content"
      [attr.data-chips]="!!(positionerProps()?.anchor ?? positioner.anchor())"
      [class]="computedClass()"
    >
      <ng-content />
    </div>
  `,
})
class ComboboxContent {
  readonly positionerProps = input<PositionerProps>()
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly positioner = inject(ComboboxPositionerPrimitive)
  protected readonly positionerClassName = comboboxContentPositionerClassName
  protected readonly computedClass = computed(() => cn(comboboxContentClassName, this.userClass()))
}

/**
 * `<div uiComboboxList>`: the Base UI list. Write the items in it, or one
 * `<ng-template uiComboboxCollection let-item>` that renders each filtered item.
 */
@Directive({
  selector: '[uiComboboxList]',
  hostDirectives: [
    { directive: ComboboxListPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'combobox-list', '[class]': 'computedClass()' },
})
class ComboboxList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(comboboxListClassName, this.userClass()))
}

/** `<div uiComboboxItem [value]="item">{{ item }}</div>`: its content, then lucide's check. */
@Component({
  selector: '[uiComboboxItem]',
  imports: [ComboboxItemIndicatorPrimitive],
  hostDirectives: [
    {
      directive: ComboboxItemPrimitive,
      inputs: ['value', 'index', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'combobox-item', '[class]': 'computedClass()' },
  template: `<ng-content /><span hamurComboboxItemIndicator [class]="indicatorClassName"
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
class ComboboxItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly indicatorClassName = comboboxItemIndicatorClassName
  protected readonly iconClassName = comboboxIconClassName
  protected readonly computedClass = computed(() => cn(comboboxItemClassName, this.userClass()))
}

@Directive({
  selector: '[uiComboboxGroup]',
  hostDirectives: [
    { directive: ComboboxGroupPrimitive, inputs: ['items', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'combobox-group', '[class]': 'computedClass()' },
})
class ComboboxGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(this.userClass()))
}

@Directive({
  selector: '[uiComboboxLabel]',
  hostDirectives: [
    { directive: ComboboxGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'combobox-label', '[class]': 'computedClass()' },
})
class ComboboxLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(comboboxLabelClassName, this.userClass()))
}

@Directive({
  selector: '[uiComboboxTriggerLabel]',
  hostDirectives: [{ directive: ComboboxLabelPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'combobox-trigger-label', '[class]': 'computedClass()' },
})
class ComboboxTriggerLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(comboboxTriggerLabelClassName, this.userClass()),
  )
}

/**
 * `<ng-template uiComboboxCollection let-item>`: the Base UI collection, which renders the
 * template for each filtered item (or each item of the enclosing group). A template has no element,
 * so no `data-slot`.
 */
@Directive({
  selector: 'ng-template[uiComboboxCollection]',
  hostDirectives: [ComboboxCollectionPrimitive],
})
class ComboboxCollection {}

@Directive({
  selector: '[uiComboboxEmpty]',
  hostDirectives: [{ directive: ComboboxEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'combobox-empty', '[class]': 'computedClass()' },
})
class ComboboxEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(comboboxEmptyClassName, this.userClass()))
}

@Directive({
  selector: '[uiComboboxSeparator]',
  hostDirectives: [
    { directive: ComboboxSeparatorPrimitive, inputs: ['orientation', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'combobox-separator', '[class]': 'computedClass()' },
})
class ComboboxSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(comboboxSeparatorClassName, this.userClass()),
  )
}

/**
 * `<div uiComboboxChips #chips>`: the Base UI chips. Pass the element as `ComboboxContent`'s
 * `anchor` (`[anchor]="chips"`), or a `useComboboxAnchor()` holder that `ref` fills, as React's
 * `ref={anchor}` does.
 */
@Directive({
  selector: '[uiComboboxChips]',
  hostDirectives: [{ directive: ComboboxChipsPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'combobox-chips', '[class]': 'computedClass()' },
})
class ComboboxChips {
  private readonly element = inject<ElementRef<HTMLDivElement>>(ElementRef).nativeElement
  /** Gets the element as React's `ref` does: when it is set, and `null` when the chips go. */
  readonly ref = input<ComboboxAnchor | undefined, ComboboxAnchor | undefined>(undefined, {
    transform: (ref: ComboboxAnchor | undefined) => {
      if (ref) ref.current = this.element
      return ref
    },
  })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(comboboxChipsClassName, this.userClass()))

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      const ref = this.ref()
      if (ref?.current === this.element) ref.current = null
    })
  }
}

/** `<div uiComboboxChip>Apple</div>`: its content, then a ghost Button that removes it. */
@Component({
  selector: '[uiComboboxChip]',
  imports: [Button, ComboboxChipRemovePrimitive],
  hostDirectives: [{ directive: ComboboxChipPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'combobox-chip', '[class]': 'computedClass()' },
  template: `
    <ng-content />
    @if (showRemove()) {
      <button
        hamurComboboxChipRemove
        uiButton
        data-slot="combobox-chip-remove"
        aria-label="Remove item"
        [variant]="'ghost'"
        [size]="'icon-xs'"
        [class]="removeClassName"
      >
        <svg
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
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </button>
    }
  `,
})
class ComboboxChip {
  readonly showRemove = input(true, { transform: booleanAttribute })
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly removeClassName = comboboxChipRemoveClassName
  protected readonly iconClassName = comboboxIconClassName
  protected readonly computedClass = computed(() => cn(comboboxChipClassName, this.userClass()))
}

/** `<input uiComboboxChipsInput>`: the Base UI input inside the chips. */
@Directive({
  selector: '[uiComboboxChipsInput]',
  hostDirectives: [
    { directive: ComboboxInputPrimitive, inputs: ['id', 'disabled', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'combobox-chip-input', '[class]': 'computedClass()' },
})
class ComboboxChipsInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(comboboxChipInputClassName, this.userClass()),
  )
}

/** A holder for `ComboboxChips`' `ref` and `ComboboxContent`'s `anchor`, as shadcn's `useRef`. */
function useComboboxAnchor(): ComboboxAnchor {
  return { current: null }
}

@Directive({
  selector: '[uiComboboxStatus]',
  hostDirectives: [{ directive: ComboboxStatusPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'combobox-status', '[class]': 'computedClass()' },
})
class ComboboxStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(comboboxStatusClassName, this.userClass()))
}

@Directive({
  selector: '[uiComboboxRow]',
  hostDirectives: [{ directive: ComboboxRowPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'combobox-row', '[class]': 'computedClass()' },
})
class ComboboxRow {
  readonly userClass = input<ClassValue>('', { alias: 'class' })
  protected readonly computedClass = computed(() => cn(comboboxRowClassName, this.userClass()))
}

export {
  ComboboxRow,
  ComboboxStatus,
  Combobox,
  ComboboxInput,
  ComboboxContent,
  ComboboxList,
  ComboboxItem,
  ComboboxGroup,
  ComboboxLabel,
  ComboboxTriggerLabel,
  ComboboxCollection,
  ComboboxEmpty,
  ComboboxSeparator,
  ComboboxChips,
  ComboboxChip,
  ComboboxChipsInput,
  ComboboxTrigger,
  ComboboxValue,
  useComboboxAnchor,
}
