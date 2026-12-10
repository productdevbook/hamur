'use client'
import * as React from 'react'
import {
  currencyInputPrimitive,
  currencyInputTags,
  warnCurrencyInputInputProps,
} from '@hamur/ui-dom/currency-input'
import type { CurrencyInputApi } from '@hamur/ui-dom/currency-input'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import type { CurrencyInputRootState } from '../root/CurrencyInputRoot'

const RootContext = instanceContext(currencyInputPrimitive)

/**
 * The text input that shows the amount formatted while the user types. It is the field's
 * labelled control; its value is the Root's.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Currency Input](https://base-ui.com/react/components/currency-input)
 */
export const CurrencyInputInput = function CurrencyInputInput(props: CurrencyInputInput.Props) {
  // The type, value, name and constraints are the Root's; the Input warns about them and drops them.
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
    ...rest
  } = props as CurrencyInputInput.Props & Record<string, unknown>
  const instance = useRootInstance(RootContext, 'CurrencyInput')
  useLabelableId({ id: props.id })
  const [initialText] = React.useState(() => (instance.api as CurrencyInputApi).model().text)
  const misplacedRef = React.useRef({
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
  })
  React.useEffect(() => {
    warnCurrencyInputInputProps({ type, ...misplacedRef.current })
  }, [type])
  return usePart(
    instance,
    'control',
    { ...rest, defaultValue: initialText, suppressHydrationWarning: true },
    currencyInputTags.control,
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<CurrencyInputInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface CurrencyInputInputState extends CurrencyInputRootState {}

export interface CurrencyInputInputProps extends Omit<
  BaseUIComponentProps<'input', CurrencyInputInputState>,
  | 'type'
  | 'value'
  | 'defaultValue'
  | 'name'
  | 'required'
  | 'disabled'
  | 'min'
  | 'max'
  | 'step'
  | 'pattern'
  | 'minLength'
  | 'maxLength'
  | 'inputMode'
  | 'autoComplete'
  | 'autoCorrect'
  | 'spellCheck'
> {
  /**
   * The input's type. Any other value than `'text'` renders `'text'`, since the caret is placed
   * with the selection API.
   * @default 'text'
   */
  type?: 'text' | undefined
  /**
   * The virtual keyboard to show. Derived from the device, the precision and whether negatives
   * are allowed when not given.
   */
  inputMode?: React.ComponentProps<'input'>['inputMode'] | undefined
  /**
   * The `autocomplete` hint, such as `'transaction-amount'`.
   * @default 'off'
   */
  autoComplete?: React.ComponentProps<'input'>['autoComplete'] | undefined
  /**
   * The `autocorrect` hint for virtual keyboards.
   * @default 'off'
   */
  autoCorrect?: string | undefined
  /**
   * Whether the browser checks the spelling of the value.
   * @default false
   */
  spellCheck?: React.ComponentProps<'input'>['spellCheck'] | undefined
}

export namespace CurrencyInputInput {
  export type State = CurrencyInputInputState
  export type Props = CurrencyInputInputProps
}
