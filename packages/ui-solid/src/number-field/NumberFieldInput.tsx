import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { numberFieldPrimitive, numberFieldTags } from '@hamur/ui-dom/number-field'
import type { PartProps } from '../internals/Element'
import { invoke, usePart, useRootInstance } from '../internals/primitive'
import type { NumberFieldRootState } from './context'

/**
 * The native input for the number field.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldInput(props: NumberFieldInputProps): JSX.Element {
  const instance = useRootInstance(numberFieldPrimitive, 'NumberField')
  // A change the primitive rejects leaves the `value` attribute as it was, which Solid does not
  // write again: the input shows that text again, as a controlled input does.
  const showText = (name: 'onInput' | 'onChange') => (event: Event) => {
    invoke(props[name], event)
    const input = event.currentTarget as HTMLInputElement
    queueMicrotask(() => {
      const text = instance.part('control').evaluate({}).attrs.value
      if (text !== undefined && input.value !== text) input.value = text
    })
  }
  return usePart(
    instance,
    'control',
    merge(props, { onInput: showText('onInput'), onChange: showText('onChange') }) as never,
    numberFieldTags.control,
  )
}

export interface NumberFieldInputState extends NumberFieldRootState {}

export interface NumberFieldInputProps
  extends
    PartProps<NumberFieldInputState>,
    Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * A user-friendly description of the input's role for assistive tech. This is a role
   * description, not an accessible name; use `Field.Label` or `aria-label` to name the control.
   * @default 'Number field'
   */
  'aria-roledescription'?: string | undefined
}

export namespace NumberFieldInput {
  export type State = NumberFieldInputState
  export type Props = NumberFieldInputProps
}
