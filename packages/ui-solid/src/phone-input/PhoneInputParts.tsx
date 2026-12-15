import { createComponent, createContext, isHydrating, merge, untrack, useContext } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import {
  phoneInputCallingCodeState,
  phoneInputFlagState,
  phoneInputModel,
  phoneInputPrimitive,
  phoneInputTags,
  phoneInputValueState,
} from '@hamur/ui-dom/phone-input'
import type { PartProps } from '../internals/Element'
import { useLabelableId } from '../internals/field'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import { ComboboxItemContext } from '../combobox/store'
import { parts } from './PhoneInputRoot'
import type { PhoneInputRootState } from './PhoneInputRoot'

const TriggerContext = createContext(false)
const useInstance = () => useRootInstance(phoneInputPrimitive, 'PhoneInput')

/** Opens the country picker. Name it with `aria-label`. Renders a `<button>` element. */
export function PhoneInputTrigger(props: PhoneInputTriggerProps): JSX.Element {
  return createComponent(TriggerContext, {
    value: true,
    get children() {
      return createComponent(parts.Trigger, props as never)
    },
  })
}

/** The number. Its value is the Root's: the text is formatted as it is typed. Renders an `<input>` element. */
export function PhoneInputInput(props: PhoneInputInputProps): JSX.Element {
  const instance = useInstance()
  useLabelableId({ id: () => props.id })
  // The controller owns the text after the first one.
  const initialText = untrack(
    () => phoneInputModel(instance.state as never, instance.options as never).text,
  )
  const adopting = isHydrating()
  return usePart(
    instance,
    'control',
    merge(props, {
      [isServer ? 'value' : 'prop:defaultValue']: initialText,
      get ref() {
        return [
          props.ref,
          (element: HTMLInputElement) => {
            if (!adopting && element.value !== initialText) element.value = initialText
          },
        ]
      },
    }) as never,
    phoneInputTags.control,
  )
}

const nameOf = (state: any, options: any) => phoneInputValueState(state, options, {}).name
const countryOf = (state: any, options: any) => phoneInputValueState(state, options, {}).country

/** The name of the country, or the placeholder without one. Renders a `<span>` element. */
export function PhoneInputValue(props: PhoneInputValueProps): JSX.Element {
  const instance = useInstance()
  const name = useSelect(instance, nameOf)
  const country = useSelect(instance, countryOf)
  return usePart(
    instance,
    'value',
    merge(props, {
      get children() {
        const given = props.children
        if (typeof given === 'function')
          return (given as (country: string | null) => JSX.Element)(country())
        return given ?? name() ?? props.placeholder ?? null
      },
    }) as never,
    phoneInputTags.value,
  )
}

/** The flag of the country, or of the item it is in. Renders a `<span>` element. */
export function PhoneInputFlag(props: PhoneInputFlagProps): JSX.Element {
  const instance = useInstance()
  const item = useContext(ComboboxItemContext)
  // An item's value is its key in the list: it does not change while the item is mounted.
  const itemRegion = item ? (untrack(item) as string) : undefined
  const region = () => itemRegion
  const flag = useSelect(
    instance,
    (state, options) => phoneInputFlagState(state, options, { region: region() }).flag,
  )
  return usePart(
    instance,
    'flag',
    merge(props, {
      get region() {
        return region()
      },
      get children() {
        return props.children ?? flag()
      },
    }) as never,
    phoneInputTags.flag,
  )
}

/** The calling code of the country, or of the item it is in: `+90`. Renders a `<span>` element. */
export function PhoneInputCallingCode(props: PhoneInputCallingCodeProps): JSX.Element {
  const instance = useInstance()
  const item = useContext(ComboboxItemContext)
  const inTrigger = useContext(TriggerContext)
  const itemRegion = item ? (untrack(item) as string) : undefined
  const region = () => itemRegion
  const placement = item ? 'item' : inTrigger ? 'trigger' : 'outside'
  const text = useSelect(
    instance,
    (state, options) =>
      phoneInputCallingCodeState(state, options, { region: region(), placement }).text,
  )
  return usePart(
    instance,
    'callingCode',
    merge(props, {
      placement,
      get region() {
        return region()
      },
      get children() {
        return props.children ?? text()
      },
    }) as never,
    phoneInputTags.callingCode,
  )
}

export interface PhoneInputTriggerState {
  open: boolean
  disabled: boolean
  readOnly: boolean
  country: string | null
}
export interface PhoneInputTriggerProps extends PartProps<PhoneInputTriggerState> {
  disabled?: boolean | undefined
  [attribute: string]: any
}
export namespace PhoneInputTrigger {
  export type State = PhoneInputTriggerState
  export type Props = PhoneInputTriggerProps
}

export interface PhoneInputInputState extends PhoneInputRootState {}
export interface PhoneInputInputProps
  extends
    PartProps<PhoneInputInputState>,
    Omit<
      JSX.InputHTMLAttributes<HTMLInputElement>,
      | 'class'
      | 'style'
      | 'ref'
      | 'children'
      | 'id'
      | 'type'
      | 'value'
      | 'defaultValue'
      | 'name'
      | 'required'
      | 'disabled'
      | 'pattern'
      | 'autoComplete'
    > {
  id?: string | undefined
  /** The `autocomplete` hint: `tel` lets the browser fill the whole number. */
  autoComplete?: string | undefined
}
export namespace PhoneInputInput {
  export type State = PhoneInputInputState
  export type Props = PhoneInputInputProps
}

export interface PhoneInputValueState {
  country: string | null
  name: string | null
}
export interface PhoneInputValueProps extends Omit<PartProps<PhoneInputValueState>, 'children'> {
  /** The text, or a function of the country. Defaults to the country's name. */
  children?: JSX.Element | ((country: string | null) => JSX.Element)
  /** The text shown with no country. */
  placeholder?: string | undefined
  [attribute: string]: any
}
export namespace PhoneInputValue {
  export type State = PhoneInputValueState
  export type Props = PhoneInputValueProps
}

export interface PhoneInputFlagState {
  region: string | null
  flag: string
}
export interface PhoneInputFlagProps extends PartProps<PhoneInputFlagState> {
  [attribute: string]: any
}
export namespace PhoneInputFlag {
  export type State = PhoneInputFlagState
  export type Props = PhoneInputFlagProps
}

export interface PhoneInputCallingCodeState {
  region: string | null
  callingCode: string | null
  /** Whether the Input's text has its own `+` and calling code. */
  hidden: boolean
}
export interface PhoneInputCallingCodeProps extends PartProps<PhoneInputCallingCodeState> {
  [attribute: string]: any
}
export namespace PhoneInputCallingCode {
  export type State = PhoneInputCallingCodeState
  export type Props = PhoneInputCallingCodeProps
}
