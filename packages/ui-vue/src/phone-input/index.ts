import { defineComponent, h, inject, provide } from 'vue'
import type { InjectionKey } from 'vue'
import { formatPhoneInput, getPhoneInputCountries, parsePhoneInput } from '@hamur/ui-core'
import type {
  PhoneInputChangeEventDetails,
  PhoneInputCountry,
  PhoneInputCountryChangeEventDetails,
  PhoneInputFormat,
  PhoneInputInvalidEventDetails,
  PhoneInputLengthError,
  PhoneInputMetadata,
  PhoneInputNumberFormat,
  PhoneInputParsed,
  PhoneInputRegion,
  PhoneInputRootState,
} from '@hamur/ui-core'
import { phoneInputModel, phoneInputPrimitive, phoneInputTags } from '@hamur/ui-dom/phone-input'
import type { PhoneInputMetadataLoader } from '@hamur/ui-dom/phone-input'
import { provideLabelable, useFieldContext, useLabelableContext } from '../internals'
import { isHydrating, isServerRendering } from '../server'
import type { PartLife, RootCapability } from '../primitive'
import type { InputRef } from '../primitive-form'
import { formControl, rootControl, useHiddenInput } from '../primitive-form'
import { usePart } from '../primitive'
import { anchoredPopupParts } from '../primitive-popup-anchored'
import { ItemValueKey } from '../listbox/lives'
import {
  ComboboxEmpty,
  ComboboxGroup,
  ComboboxGroupLabel,
  ComboboxIcon,
  ComboboxInput,
  ComboboxItem,
  ComboboxItemIndicator,
  ComboboxList,
  ComboboxPopup,
  ComboboxPortal,
  ComboboxPositioner,
  ComboboxSeparator,
  ComboboxStatus,
} from '../combobox/base'

export type {
  PhoneInputCountry,
  PhoneInputFormat,
  PhoneInputLengthError,
  PhoneInputMetadata,
  PhoneInputMetadataLoader,
  PhoneInputNumberFormat,
  PhoneInputParsed,
  PhoneInputRegion,
  PhoneInputRootState,
}
export type PhoneInputRootChangeEventDetails = PhoneInputChangeEventDetails
export type PhoneInputRootCountryChangeEventDetails = PhoneInputCountryChangeEventDetails
export type PhoneInputRootInvalidEventDetails = PhoneInputInvalidEventDetails

const TriggerKey: InjectionKey<true> = Symbol('PhoneInputTrigger')

const base = rootControl({ eager: 'event' })

/**
 * The Root's Field side on its group element: the labelable scope of its own outside a Field, and
 * the hidden inputs of the number and the region after its children.
 */
const root: RootCapability<{ inputRef?: InputRef | undefined }> = {
  ...base,
  displayName: 'PhoneInput',
  props: { inputRef: formControl.props.inputRef },
  before(props, attrs) {
    if (!useLabelableContext().provided) provideLabelable()
    return () => ({
      hasValueChangeHandler: props.onValueChange != null || attrs['onUpdate:value'] != null,
    })
  },
  setup(instance, props, attrs, expose, sync) {
    const control = base.setup(instance, props, attrs, expose, sync)
    const { validation } = useFieldContext()
    const value = useHiddenInput(
      instance,
      validation,
      () => props.inputRef as InputRef | undefined,
      'valueInput',
    )
    const country = usePart(instance, 'countryInput', 'input')
    return {
      ...control,
      attrs(rest) {
        const { onFocus, onBlur, ...merged } = control.attrs(rest)
        return {
          ...merged,
          onFocusin: [merged.onFocusin, onFocus].flat().filter(Boolean),
          onFocusout: [merged.onFocusout, onBlur].flat().filter(Boolean),
        }
      },
      end: () => [value({}, {})!, country({}, {})!].filter(Boolean),
    }
  },
}

/** The number's input: it starts with the text the controller formats, which it writes from then on. */
const controlLife: PartLife = (instance, _props, attrs, element, expose) => {
  expose?.({
    inputRef: {
      get current() {
        return (element() as HTMLInputElement | undefined) ?? null
      },
    },
  })
  const fromServer = isServerRendering() || isHydrating()
  const text = phoneInputModel(instance.state as never, instance.options as never).text
  return {
    attrs: fromServer ? { ...attrs, defaultValue: text } : attrs,
    // The server writes the text as the attribute; on the client it is written to the element, which puts the caret after it.
    ref(input) {
      if (input && !fromServer) (input as HTMLInputElement).value = text
    },
  }
}

const valueLife: PartLife = () => ({
  children: (slot) =>
    slot
      ? ({ state }) => slot(state as never)
      : ({ state }) => [state.name ?? state.placeholder ?? ''],
})

const flagLife: PartLife = (_instance, props) => {
  const item = inject(ItemValueKey, undefined)
  return {
    get props() {
      return { ...props, region: item ? (item() as string) : undefined }
    },
    children: (slot) => slot ?? (({ state }) => [state.flag]),
  }
}

const callingCodeLife: PartLife = (_instance, props) => {
  const item = inject(ItemValueKey, undefined)
  const inTrigger = inject(TriggerKey, false)
  const placement = item ? 'item' : inTrigger ? 'trigger' : 'outside'
  return {
    get props() {
      return { ...props, region: item ? (item() as string) : undefined, placement }
    },
    children: (slot) => slot ?? (({ state }) => [state.text]),
  }
}

const parts = anchoredPopupParts(
  phoneInputPrimitive,
  phoneInputTags,
  'PhoneInput',
  {},
  {
    capability: root,
    commits: true,
    bindFirst: true,
    lives: { control: controlLife, value: valueLife, flag: flagLife, callingCode: callingCodeLife },
  },
)

/**
 * Groups all parts of the phone input: the country picker and the number. Renders a `<div>`
 * element, with the hidden inputs of the number and the region after its children.
 */
export const PhoneInputRoot = parts.Root

/** Opens the country picker. Name it with `aria-label`. Renders a `<button>` element. */
export const PhoneInputTrigger = /* @__PURE__ */ defineComponent({
  name: 'PhoneInputTrigger',
  inheritAttrs: false,
  setup(_props, { attrs, slots, expose }) {
    provide(TriggerKey, true)
    let inner: { $el?: Element | null } | null = null
    expose({
      get $el() {
        return inner?.$el ?? null
      },
    })
    return () =>
      h(
        parts.Trigger as never,
        {
          ...attrs,
          ref: (value: any) => {
            inner = value
          },
        },
        slots,
      )
  },
}) as unknown as typeof parts.Trigger

/** The number. Its value is the Root's: the text is formatted as it is typed. Renders an `<input>` element. */
export const PhoneInputInput = parts.Control

/** The name of the country, or the placeholder without one. Renders a `<span>` element. */
export const PhoneInputValue = parts.Value

/** The flag of the country, or of the item it is in. Renders a `<span>` element. */
export const PhoneInputFlag = parts.Flag

/** The calling code of the country, or of the item it is in: `+90`. Renders a `<span>` element. */
export const PhoneInputCallingCode = parts.CallingCode

export const PhoneInputIcon = ComboboxIcon
export const PhoneInputPortal = ComboboxPortal
export const PhoneInputPositioner = ComboboxPositioner
export const PhoneInputPopup = ComboboxPopup
export const PhoneInputSearch = ComboboxInput
export const PhoneInputList = ComboboxList
export const PhoneInputGroup = ComboboxGroup
export const PhoneInputGroupLabel = ComboboxGroupLabel
export const PhoneInputSeparator = ComboboxSeparator
export const PhoneInputItem = ComboboxItem
export const PhoneInputItemIndicator = ComboboxItemIndicator
export const PhoneInputEmpty = ComboboxEmpty
export const PhoneInputStatus = ComboboxStatus

export const PhoneInput = {
  Root: PhoneInputRoot,
  Trigger: PhoneInputTrigger,
  Value: PhoneInputValue,
  Flag: PhoneInputFlag,
  CallingCode: PhoneInputCallingCode,
  Icon: PhoneInputIcon,
  Input: PhoneInputInput,
  Portal: PhoneInputPortal,
  Positioner: PhoneInputPositioner,
  Popup: PhoneInputPopup,
  Search: PhoneInputSearch,
  List: PhoneInputList,
  Group: PhoneInputGroup,
  GroupLabel: PhoneInputGroupLabel,
  Separator: PhoneInputSeparator,
  Item: PhoneInputItem,
  ItemIndicator: PhoneInputItemIndicator,
  Empty: PhoneInputEmpty,
  Status: PhoneInputStatus,
  format: formatPhoneInput,
  parse: parsePhoneInput,
  getCountries: getPhoneInputCountries,
}
