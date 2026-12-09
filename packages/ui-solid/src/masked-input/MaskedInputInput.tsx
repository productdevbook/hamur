import { createEffect, isHydrating, merge, omit, untrack } from 'solid-js'
import { isServer } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import type { MaskedInputType } from '@hamur/ui-core'
import {
  maskedInputPrimitive,
  maskedInputTags,
  warnMaskedInputInputProps,
} from '@hamur/ui-dom/masked-input'
import type { MaskedInputApi } from '@hamur/ui-dom/masked-input'
import type { PartProps } from '../internals/Element'
import { useLabelableId } from '../internals/field'
import { usePart, useRootInstance } from '../internals/primitive'
import type { MaskedInputRootState } from './MaskedInputRoot'

const MISPLACED = [
  'value',
  'defaultValue',
  'onValueChange',
  'name',
  'required',
  'disabled',
  'pattern',
  'minLength',
  'maxLength',
]

/**
 * The text input whose text follows the mask. It is the field's labelled control; its value is
 * the Root's.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Masked Input](https://base-ui.com/react/components/masked-input)
 */
export function MaskedInputInput(props: MaskedInputInputProps): JSX.Element {
  const loose = props as MaskedInputInputProps & Record<string, unknown>
  const instance = useRootInstance(maskedInputPrimitive, 'MaskedInput')
  useLabelableId({ id: () => props.id })
  // The controller owns the text after the first one.
  const initialText = untrack(() => (instance.api as MaskedInputApi).model().text)
  const adopting = isHydrating()
  const misplaced = untrack(() => Object.fromEntries(MISPLACED.map((name) => [name, loose[name]])))
  createEffect(
    () => props.type,
    (type) => warnMaskedInputInputProps({ type, ...misplaced }),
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
    maskedInputTags.control,
  )
}

export interface MaskedInputInputState extends MaskedInputRootState {}

export interface MaskedInputInputProps
  extends
    PartProps<MaskedInputInputState>,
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
      | 'minLength'
      | 'maxLength'
      | 'inputMode'
      | 'autoCapitalize'
      | 'autoCorrect'
      | 'spellCheck'
    > {
  id?: string | undefined
  /**
   * The input's type. `'tel'` suits a phone mask; any other value renders `'text'`.
   * @default 'text'
   */
  type?: MaskedInputType | undefined
  /**
   * The virtual keyboard to show. Derived from the mask when not given: `'numeric'` when every
   * slot takes digits only, `'text'` otherwise.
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
   * The `autocapitalize` hint for virtual keyboards. Derived from the mask when not given:
   * `'characters'` when every letter slot upper-cases, `'off'` otherwise.
   */
  autoCapitalize?: string | undefined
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

export namespace MaskedInputInput {
  export type State = MaskedInputInputState
  export type Props = MaskedInputInputProps
}
