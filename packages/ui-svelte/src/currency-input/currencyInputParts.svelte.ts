import { getContext, setContext, untrack } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
import { ownerDocument } from '@hamur/ui-utils/owner'
import { activeElement } from '@hamur/ui-utils/shadowDom'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import {
  warnCurrencyInputInputProps,
  warnCurrencyInputSymbolPlacement,
} from '@hamur/ui-dom/currency-input'
import type { CurrencyInputApi } from '@hamur/ui-dom/currency-input'
import {
  provideLabelable,
  useIdScope,
  useLabelableContext,
  useLabelableId,
} from '../internals/internals.svelte'
import { useFormControl } from '../internals/primitive-form.svelte'
import {
  nameComponent,
  normalizeProps,
  useInstance,
  useSelect,
} from '../internals/primitive.svelte'

type Props = Record<string | symbol, any>
type Hooked = { slot: () => Props; rest: () => Props }
type HiddenRef = (node: HTMLElement | null) => void

nameComponent('currency-input', 'CurrencyInput')

const hiddenKey = Symbol('CurrencyInputHiddenInput')

/** The ref of the hidden input the Root renders last: it is the Field's input too. */
export const useCurrencyInputHiddenRef = () => getContext<HiddenRef>(hiddenKey)

function useRoot() {
  const instance = useInstance('currency-input')
  if (!instance) {
    throw new Error(
      'Base UI: CurrencyInputRootContext is missing. CurrencyInput parts must be placed within <CurrencyInput.Root>.',
    )
  }
  return instance
}

/**
 * The Root's `hasValueChangeHandler` option, and the labelable scope that names its Input: inside a
 * Field the Field's own, outside one the Root's.
 */
export function useCurrencyInputRootOptions(uid: string, authored: () => Props) {
  useIdScope(uid)
  if (!useLabelableContext().provided) provideLabelable()
  return () => ({ hasValueChangeHandler: authored().onValueChange !== undefined })
}

/**
 * The Field side of the Root. Its parts own the focus (the Input holds it, the Root's `focus` does
 * not bubble in Svelte), so the Field hears the Root's `focusin` and `focusout`.
 */
export function useCurrencyInputRoot(
  instance: AnyInstance,
  uid: string,
  options: () => Props,
  restProps: () => Props,
) {
  const own = () => normalizeProps(restProps())
  const control = useFormControl(
    instance,
    uid,
    options,
    () => {
      const { inputRef: _inputRef, ...rest } = own()
      return { ...rest, onfocus: rest.onfocusin, onblur: rest.onfocusout }
    },
    () => own().inputRef,
  )
  setContext(hiddenKey, control.inputRef)
  return () => {
    const { onfocus, onblur } = own()
    const rest = control.rest()
    return { ...rest, onfocus, onblur, onfocusin: rest.onfocus, onfocusout: rest.onblur }
  }
}

/** The text is the Root's: the Input writes only the first text, the controller every later one. */
export function useCurrencyInputInput(
  slotProps: () => Props,
  restProps: () => Props,
  uid: string,
): Hooked {
  useIdScope(uid)
  const instance = useRoot()
  useLabelableId({ id: () => restProps().id })
  const initialText = untrack(() => (instance.api as unknown as CurrencyInputApi).model().text)
  const misplaced = untrack(() => {
    const {
      type,
      value,
      defaultValue,
      onValueChange,
      name,
      required,
      disabled,
      min,
      max,
      step,
      pattern,
      minLength,
      maxLength,
    } = restProps()
    return {
      type,
      value,
      defaultValue,
      onValueChange,
      name,
      required,
      disabled,
      min,
      max,
      step,
      pattern,
      minLength,
      maxLength,
    }
  })
  $effect(() => {
    untrack(() => warnCurrencyInputInputProps(misplaced))
  })
  const key = createAttachmentKey()
  // The first text is the element's default, whose caret an engine leaves at the start; a value write puts it at the end.
  const placeCaret = (element: HTMLInputElement) => {
    if (element.value === initialText && activeElement(ownerDocument(element)) !== element) {
      element.setSelectionRange(initialText.length, initialText.length)
    }
  }
  return {
    slot: slotProps,
    rest: () => {
      const {
        type: _type,
        value: _value,
        defaultValue: _defaultValue,
        onValueChange: _onValueChange,
        name: _name,
        required: _required,
        disabled: _disabled,
        min: _min,
        max: _max,
        step: _step,
        pattern: _pattern,
        minLength: _minLength,
        minlength: _minlength,
        maxLength: _maxLength,
        maxlength: _maxlength,
        ...rest
      } = restProps()
      return { ...rest, defaultValue: initialText, [key]: placeCaret }
    },
  }
}

/** The Symbol renders only with `currencyPlacement="outside"`, and warns when it is placed without. */
export function useCurrencyInputSymbol(slotProps: () => Props, restProps: () => Props): Hooked {
  const placement = useSelect(useRoot(), (_, options) => options.currencyPlacement)
  $effect(() => {
    const current = placement.value
    untrack(() => warnCurrencyInputSymbolPlacement(current))
  })
  return { slot: slotProps, rest: restProps }
}
