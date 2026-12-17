import { Component, Directive, computed, input } from '@angular/core'
import { provideDefaultInputs } from '@hamur/ui-angular/combobox'
import {
  PhoneInputRoot as PhoneInputRootPrimitive,
  PhoneInputTrigger as PhoneInputTriggerPrimitive,
  PhoneInputValue as PhoneInputValuePrimitive,
  PhoneInputFlag as PhoneInputFlagPrimitive,
  PhoneInputCallingCode as PhoneInputCallingCodePrimitive,
  PhoneInputIcon as PhoneInputIconPrimitive,
  PhoneInputInput as PhoneInputInputPrimitive,
  PhoneInputPortal as PhoneInputPortalPrimitive,
  PhoneInputPositioner as PhoneInputPositionerPrimitive,
  PhoneInputPopup as PhoneInputPopupPrimitive,
  PhoneInputSearch as PhoneInputSearchPrimitive,
  PhoneInputList as PhoneInputListPrimitive,
  PhoneInputGroup as PhoneInputGroupPrimitive,
  PhoneInputGroupLabel as PhoneInputGroupLabelPrimitive,
  PhoneInputSeparator as PhoneInputSeparatorPrimitive,
  PhoneInputItem as PhoneInputItemPrimitive,
  PhoneInputItemIndicator as PhoneInputItemIndicatorPrimitive,
  PhoneInputEmpty as PhoneInputEmptyPrimitive,
  PhoneInputStatus as PhoneInputStatusPrimitive,
} from '@hamur/ui-angular/phone-input'
import {
  phoneInputCallingCodeClassName,
  phoneInputClassName,
  phoneInputEmptyClassName,
  phoneInputFlagClassName,
  phoneInputGroupLabelClassName,
  phoneInputIconClassName,
  phoneInputInputClassName,
  phoneInputItemClassName,
  phoneInputItemIndicatorClassName,
  phoneInputListClassName,
  phoneInputPopupClassName,
  phoneInputPositionerClassName,
  phoneInputSearchClassName,
  phoneInputSeparatorClassName,
  phoneInputStatusClassName,
  phoneInputTriggerClassName,
  phoneInputValueClassName,
} from '../../styles/phone-input.ts'
import { cn } from '../../styles/utils.ts'

type ClassValue = Parameters<typeof cn>[number]

// No shadcn item: one name per Base UI part, over `@hamur/ui-angular/phone-input` with every input and output passed through; the popup parts are the Combobox's. The popup is written as `<ng-template uiPhoneInputPortal>` > `uiPhoneInputPositioner` > `uiPhoneInputPopup`, and the countries as the headless `<ng-template hamurPhoneInputCollection let-region>` inside `uiPhoneInputList`.

/** `<div uiPhoneInput [metadata]="metadata" defaultCountry="US">`. */
@Directive({
  selector: '[uiPhoneInput]',
  hostDirectives: [
    {
      directive: PhoneInputRootPrimitive,
      inputs: [
        'locale',
        'disabled',
        'readOnly',
        'required',
        'name',
        'form',
        'value',
        'defaultValue',
        'country',
        'defaultCountry',
        'metadata',
        'countries',
        'format',
        'normalizeValue',
        'countryName',
        'loadMetadata',
        'getCountryName',
        'inputRef',
        'className',
        'styleFn',
      ],
      outputs: ['valueChange', 'countryChange', 'valueInvalid'],
    },
  ],
  host: { 'data-slot': 'phone-input', '[class]': 'computedClass()' },
})
class PhoneInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputClassName, this.userClass()))
}

@Directive({
  selector: '[uiPhoneInputTrigger]',
  hostDirectives: [
    {
      directive: PhoneInputTriggerPrimitive,
      inputs: ['nativeButton', 'disabled', 'id', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'phone-input-trigger', '[class]': 'computedClass()' },
})
class PhoneInputTrigger {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(phoneInputTriggerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPhoneInputValue]',
  hostDirectives: [
    { directive: PhoneInputValuePrimitive, inputs: ['placeholder', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'phone-input-value', '[class]': 'computedClass()' },
})
class PhoneInputValue {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputValueClassName, this.userClass()))
}

@Directive({
  selector: '[uiPhoneInputFlag]',
  hostDirectives: [{ directive: PhoneInputFlagPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'phone-input-flag', '[class]': 'computedClass()' },
})
class PhoneInputFlag {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputFlagClassName, this.userClass()))
}

@Directive({
  selector: '[uiPhoneInputCallingCode]',
  hostDirectives: [{ directive: PhoneInputCallingCodePrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'phone-input-calling-code', '[class]': 'computedClass()' },
})
class PhoneInputCallingCode {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(phoneInputCallingCodeClassName, this.userClass()),
  )
}

/** `<span uiPhoneInputIcon>`: lucide's Chevron Down unless it has content. */
@Component({
  selector: '[uiPhoneInputIcon]',
  hostDirectives: [{ directive: PhoneInputIconPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'phone-input-icon', '[class]': 'computedClass()' },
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
class PhoneInputIcon {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputIconClassName, this.userClass()))
}

/** `<input uiPhoneInputInput>`. */
@Directive({
  selector: '[uiPhoneInputInput]',
  hostDirectives: [
    { directive: PhoneInputInputPrimitive, inputs: ['autoComplete', 'id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'phone-input-input', '[class]': 'computedClass()' },
})
class PhoneInputInput {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputInputClassName, this.userClass()))
}

/** On an `ng-template`: `<ng-template uiPhoneInputPortal>`. */
@Directive({
  selector: 'ng-template[uiPhoneInputPortal]',
  hostDirectives: [
    {
      directive: PhoneInputPortalPrimitive,
      inputs: ['keepMounted', 'container', 'className', 'styleFn', 'attrs'],
    },
  ],
})
class PhoneInputPortal {}

/** `sideOffset` is 4 unless bound. */
@Directive({
  selector: '[uiPhoneInputPositioner]',
  hostDirectives: [
    {
      directive: PhoneInputPositionerPrimitive,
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
  providers: [provideDefaultInputs(PhoneInputPositionerPrimitive, { sideOffset: 4 })],
  host: { 'data-slot': 'phone-input-positioner', '[class]': 'computedClass()' },
})
class PhoneInputPositioner {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(phoneInputPositionerClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPhoneInputPopup]',
  hostDirectives: [
    {
      directive: PhoneInputPopupPrimitive,
      inputs: ['initialFocus', 'finalFocus', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'phone-input-popup', '[class]': 'computedClass()' },
})
class PhoneInputPopup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputPopupClassName, this.userClass()))
}

@Directive({
  selector: '[uiPhoneInputSearch]',
  hostDirectives: [
    { directive: PhoneInputSearchPrimitive, inputs: ['id', 'disabled', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'phone-input-search', '[class]': 'computedClass()' },
})
class PhoneInputSearch {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputSearchClassName, this.userClass()))
}

/** Write the countries in it as one `<ng-template hamurPhoneInputCollection let-region>`. */
@Directive({
  selector: '[uiPhoneInputList]',
  hostDirectives: [
    { directive: PhoneInputListPrimitive, inputs: ['children', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'phone-input-list', '[class]': 'computedClass()' },
})
class PhoneInputList {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputListClassName, this.userClass()))
}

@Directive({
  selector: '[uiPhoneInputGroup]',
  hostDirectives: [
    { directive: PhoneInputGroupPrimitive, inputs: ['items', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'phone-input-group', '[class]': 'computedClass()' },
})
class PhoneInputGroup {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(this.userClass()))
}

@Directive({
  selector: '[uiPhoneInputGroupLabel]',
  hostDirectives: [
    { directive: PhoneInputGroupLabelPrimitive, inputs: ['id', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'phone-input-group-label', '[class]': 'computedClass()' },
})
class PhoneInputGroupLabel {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(phoneInputGroupLabelClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPhoneInputSeparator]',
  hostDirectives: [
    { directive: PhoneInputSeparatorPrimitive, inputs: ['orientation', 'className', 'styleFn'] },
  ],
  host: { 'data-slot': 'phone-input-separator', '[class]': 'computedClass()' },
})
class PhoneInputSeparator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(phoneInputSeparatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPhoneInputItem]',
  hostDirectives: [
    {
      directive: PhoneInputItemPrimitive,
      inputs: ['value', 'index', 'disabled', 'nativeButton', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'phone-input-item', '[class]': 'computedClass()' },
})
class PhoneInputItem {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputItemClassName, this.userClass()))
}

/** `<span uiPhoneInputItemIndicator>` in an Item: lucide's Check unless it has content. */
@Component({
  selector: '[uiPhoneInputItemIndicator]',
  hostDirectives: [
    {
      directive: PhoneInputItemIndicatorPrimitive,
      inputs: ['keepMounted', 'className', 'styleFn'],
    },
  ],
  host: { 'data-slot': 'phone-input-item-indicator', '[class]': 'computedClass()' },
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
        <path d="M20 6 9 17l-5-5" />
      </svg>
    </ng-content>
  `,
})
class PhoneInputItemIndicator {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() =>
    cn(phoneInputItemIndicatorClassName, this.userClass()),
  )
}

@Directive({
  selector: '[uiPhoneInputEmpty]',
  hostDirectives: [{ directive: PhoneInputEmptyPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'phone-input-empty', '[class]': 'computedClass()' },
})
class PhoneInputEmpty {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputEmptyClassName, this.userClass()))
}

@Directive({
  selector: '[uiPhoneInputStatus]',
  hostDirectives: [{ directive: PhoneInputStatusPrimitive, inputs: ['className', 'styleFn'] }],
  host: { 'data-slot': 'phone-input-status', '[class]': 'computedClass()' },
})
class PhoneInputStatus {
  readonly userClass = input<ClassValue>('', { alias: 'class' })

  protected readonly computedClass = computed(() => cn(phoneInputStatusClassName, this.userClass()))
}

export {
  PhoneInput,
  PhoneInputCallingCode,
  PhoneInputEmpty,
  PhoneInputFlag,
  PhoneInputGroup,
  PhoneInputGroupLabel,
  PhoneInputIcon,
  PhoneInputInput,
  PhoneInputItem,
  PhoneInputItemIndicator,
  PhoneInputList,
  PhoneInputPopup,
  PhoneInputPortal,
  PhoneInputPositioner,
  PhoneInputSearch,
  PhoneInputSeparator,
  PhoneInputStatus,
  PhoneInputTrigger,
  PhoneInputValue,
}
