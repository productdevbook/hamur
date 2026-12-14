'use client'
import * as React from 'react'
import {
  phoneInputCallingCodeState,
  phoneInputFlagState,
  phoneInputModel,
  phoneInputPrimitive,
  phoneInputValueState,
} from '@hamur/ui-dom/phone-input'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import { ComboboxItemContext } from '../../combobox/item/ComboboxItemContext'
import { ComboboxItem } from '../../combobox/item/ComboboxItem'
import type { ComboboxItemProps, ComboboxItemState } from '../../combobox/item/ComboboxItem'
import { parts } from '../root/PhoneInputRoot'
import type { PhoneInputRootState } from '../root/PhoneInputRoot'

const RootContext = instanceContext(phoneInputPrimitive)
const useInstance = () => useRootInstance(RootContext, 'PhoneInput')
const TriggerContext = React.createContext(false)

const placementOf = (inTrigger: boolean, item: unknown) =>
  item ? 'item' : inTrigger ? 'trigger' : 'outside'

/**
 * Opens the country picker. Name it with `aria-label`.
 * Renders a `<button>` element.
 */
export function PhoneInputTrigger(
  props: PhoneInputTrigger.Props & React.RefAttributes<HTMLButtonElement>,
) {
  const Trigger = parts.Trigger as React.FC<Record<string, unknown>>
  return (
    <TriggerContext.Provider value>
      <Trigger {...props} />
    </TriggerContext.Provider>
  )
}

/**
 * The number. Its value is the Root's: the text is formatted as it is typed.
 * Renders an `<input>` element.
 */
export function PhoneInputInput(
  props: PhoneInputInput.Props & React.RefAttributes<HTMLInputElement>,
) {
  const instance = useInstance()
  useLabelableId({ id: props.id })
  const [initialText] = React.useState(
    () => phoneInputModel(instance.state as never, instance.options as never).text,
  )
  return usePart(instance, 'control', { ...props, defaultValue: initialText }, 'input')
}

const memoBy = <T,>(make: (key: string) => T) => {
  const made = new Map<string, T>()
  return (key: string) => {
    let value = made.get(key)
    if (value === undefined) {
      value = make(key)
      made.set(key, value)
    }
    return value
  }
}

const valueNameOf = (state: any, options: any) => phoneInputValueState(state, options, {}).name
const countryOf = (state: any, options: any) => phoneInputValueState(state, options, {}).country
const flagOf = memoBy(
  (region) => (state: any, options: any) =>
    phoneInputFlagState(state, options, { region: region === '' ? undefined : region }).flag,
)
const codeOf = memoBy((key) => {
  const [region, placement] = key.split(' ')
  return (state: any, options: any) =>
    phoneInputCallingCodeState(state, options, {
      region: region === '' ? undefined : region,
      placement,
    }).text
})

/**
 * The name of the country, or the placeholder without one.
 * Renders a `<span>` element.
 */
export function PhoneInputValue(
  props: PhoneInputValue.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const instance = useInstance()
  const { children, ...rest } = props
  const name = useSelect(instance, valueNameOf)
  const country = useSelect(instance, countryOf)
  const text =
    typeof children === 'function'
      ? children(country)
      : (children ?? name ?? rest.placeholder ?? null)
  return usePart(instance, 'value', { ...rest, children: text }, 'span')
}

/**
 * The flag of the country, or of the item it is in, as its two regional indicators.
 * Renders a `<span>` element.
 */
export function PhoneInputFlag(props: PhoneInputFlag.Props & React.RefAttributes<HTMLSpanElement>) {
  const instance = useInstance()
  const item = React.useContext(ComboboxItemContext)
  const region = item ? (item.value as string) : undefined
  const flag = useSelect(instance, flagOf(region ?? ''))
  return usePart(instance, 'flag', { ...props, region, children: props.children ?? flag }, 'span')
}

/**
 * The calling code of the country, or of the item it is in: `+90`.
 * Renders a `<span>` element.
 */
export function PhoneInputCallingCode(
  props: PhoneInputCallingCode.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const instance = useInstance()
  const item = React.useContext(ComboboxItemContext)
  const inTrigger = React.useContext(TriggerContext)
  const region = item ? (item.value as string) : undefined
  const placement = placementOf(inTrigger, item)
  const text = useSelect(instance, codeOf(`${region ?? ''} ${placement}`))
  return usePart(
    instance,
    'callingCode',
    { ...props, region, placement, children: props.children ?? text },
    'span',
  )
}

/**
 * A country in the list. Its children are the name; `value` is the region code.
 * Renders a `<div>` element.
 */
export const PhoneInputItem = ComboboxItem as unknown as React.ForwardRefExoticComponent<
  PhoneInputItem.Props & React.RefAttributes<HTMLDivElement>
>

export interface PhoneInputTriggerState {
  open: boolean
  disabled: boolean
  readOnly: boolean
  country: string | null
}
export interface PhoneInputTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', PhoneInputTriggerState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}
export namespace PhoneInputTrigger {
  export type State = PhoneInputTriggerState
  export type Props = PhoneInputTriggerProps
}

export interface PhoneInputInputState extends PhoneInputRootState {}
export interface PhoneInputInputProps extends Omit<
  BaseUIComponentProps<'input', PhoneInputInputState>,
  'type' | 'value' | 'defaultValue' | 'name' | 'required' | 'disabled' | 'pattern'
> {
  /**
   * The `autocomplete` hint: `tel` lets the browser fill the whole number.
   * @default 'tel'
   */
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
export interface PhoneInputValueProps extends Omit<
  BaseUIComponentProps<'span', PhoneInputValueState>,
  'children'
> {
  /**
   * The text, or a function of the country. Defaults to the country's name.
   */
  children?: React.ReactNode | ((country: string | null) => React.ReactNode)
  /**
   * The text shown with no country.
   */
  placeholder?: string | undefined
}
export namespace PhoneInputValue {
  export type State = PhoneInputValueState
  export type Props = PhoneInputValueProps
}

export interface PhoneInputFlagState {
  region: string | null
  flag: string
}
export interface PhoneInputFlagProps extends BaseUIComponentProps<'span', PhoneInputFlagState> {}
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
export interface PhoneInputCallingCodeProps extends BaseUIComponentProps<
  'span',
  PhoneInputCallingCodeState
> {}
export namespace PhoneInputCallingCode {
  export type State = PhoneInputCallingCodeState
  export type Props = PhoneInputCallingCodeProps
}

export type PhoneInputItemState = ComboboxItemState
export interface PhoneInputItemProps extends ComboboxItemProps {
  /**
   * The region code of the item.
   */
  value?: string
}
export namespace PhoneInputItem {
  export type State = PhoneInputItemState
  export type Props = PhoneInputItemProps
}
