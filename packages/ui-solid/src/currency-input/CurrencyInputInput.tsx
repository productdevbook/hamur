import { createEffect, isHydrating, merge, omit, untrack } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import {
  currencyInputPrimitive,
  currencyInputTags,
  warnCurrencyInputInputProps,
} from '@hamur/ui-dom/currency-input'
import type { CurrencyInputApi } from '@hamur/ui-dom/currency-input'
import type { PartProps } from '../internals/Element'
import { useLabelableId } from '../internals/field'
import { usePart, useRootInstance } from '../internals/primitive'
import type { CurrencyInputRootState } from './CurrencyInputRoot'

const MISPLACED = [
  'type',
  'value',
  'defaultValue',
  'onValueChange',
  'name',
  'required',
  'disabled',
  'min',
  'max',
  'step',
  'pattern',
  'minLength',
  'maxLength',
]

/**
 * The text input that shows the amount formatted while the user types. It is the field's
 * labelled control; its value is the Root's.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Currency Input](https://base-ui.com/react/components/currency-input)
 */
export function CurrencyInputInput(props: CurrencyInputInputProps): JSX.Element {
  const loose = props as CurrencyInputInputProps & Record<string, unknown>
  const instance = useRootInstance(currencyInputPrimitive, 'CurrencyInput')
  useLabelableId({ id: () => props.id })
  // The controller owns the text after the first one.
  const initialText = untrack(() => (instance.api as CurrencyInputApi).model().text)
  const adopting = isHydrating()
  const misplaced = untrack(() => Object.fromEntries(MISPLACED.map((name) => [name, loose[name]])))
  createEffect(
    () => props.type,
    (type) => warnCurrencyInputInputProps({ ...misplaced, type }),
  )
  return usePart(
    instance,
    'control',
    merge(omit(loose, ...MISPLACED), {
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
    currencyInputTags.control,
  )
}

export interface CurrencyInputInputState extends CurrencyInputRootState {}

export interface CurrencyInputInputProps
  extends
    PartProps<CurrencyInputInputState>,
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
  id?: string | undefined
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
  inputMode?:
    | 'none'
    | 'text'
    | 'tel'
    | 'url'
    | 'email'
    | 'numeric'
    | 'decimal'
    | 'search'
    | undefined
  /**
   * The `autocomplete` hint, such as `'transaction-amount'`.
   * @default 'off'
   */
  autoComplete?: string | undefined
  /**
   * The `autocorrect` hint for virtual keyboards.
   * @default 'off'
   */
  autoCorrect?: string | undefined
  /**
   * Whether the browser checks the spelling of the value.
   * @default false
   */
  spellCheck?: boolean | 'true' | 'false' | undefined
}

export namespace CurrencyInputInput {
  export type State = CurrencyInputInputState
  export type Props = CurrencyInputInputProps
}
