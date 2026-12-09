'use client'
import * as React from 'react'
import type { MaskedInputType } from '@hamur/ui-core'
import {
  maskedInputPrimitive,
  maskedInputTags,
  warnMaskedInputInputProps,
} from '@hamur/ui-dom/masked-input'
import type { MaskedInputApi } from '@hamur/ui-dom/masked-input'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import type { MaskedInputRootState } from '../root/MaskedInputRoot'

const RootContext = instanceContext(maskedInputPrimitive)

/**
 * The text input whose text follows the mask. It is the field's labelled control; its value is
 * the Root's.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Masked Input](https://base-ui.com/react/components/masked-input)
 */
export const MaskedInputInput = function MaskedInputInput(props: MaskedInputInput.Props) {
  // The value, name and constraints are the Root's; the Input warns about them and drops them.
  const {
    value,
    defaultValue,
    onValueChange,
    name,
    required,
    disabled,
    pattern,
    minLength,
    maxLength,
    ...rest
  } = props as MaskedInputInput.Props & Record<string, unknown>
  const instance = useRootInstance(RootContext, 'MaskedInput')
  useLabelableId({ id: props.id })
  const [initialText] = React.useState(() => (instance.api as MaskedInputApi).model().text)
  const misplacedRef = React.useRef({
    value,
    defaultValue,
    onValueChange,
    name,
    required,
    disabled,
    pattern,
    minLength,
    maxLength,
  })
  React.useEffect(() => {
    warnMaskedInputInputProps({ type: props.type, ...misplacedRef.current })
  }, [props.type])
  return usePart(
    instance,
    'control',
    { ...rest, defaultValue: initialText },
    maskedInputTags.control,
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<MaskedInputInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface MaskedInputInputState extends MaskedInputRootState {}

export interface MaskedInputInputProps extends Omit<
  BaseUIComponentProps<'input', MaskedInputInputState>,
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
  /**
   * The input's type. `'tel'` suits a phone mask; any other value renders `'text'`.
   * @default 'text'
   */
  type?: MaskedInputType | undefined
  /**
   * The virtual keyboard to show. Derived from the mask when not given: `'numeric'` when every
   * slot takes digits only, `'text'` otherwise.
   */
  inputMode?: React.ComponentProps<'input'>['inputMode'] | undefined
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
  spellCheck?: React.ComponentProps<'input'>['spellCheck'] | undefined
}

export namespace MaskedInputInput {
  export type State = MaskedInputInputState
  export type Props = MaskedInputInputProps
}
