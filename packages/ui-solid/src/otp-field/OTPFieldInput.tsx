import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { restoreOTPInput } from '@hamur/ui-dom'
import { otpFieldPrimitive, otpFieldTags } from '@hamur/ui-dom/otp-field'
import type { PartProps } from '../internals/Element'
import { useCompositeListItem } from '../internals/composite'
import { invoke, usePart, useRootInstance } from '../internals/primitive'
import type { OTPFieldInputState } from './context'

/**
 * An individual input slot for the OTP field.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI OTP Field](https://base-ui.com/react/components/otp-field)
 */
export function OTPFieldInput(props: OTPFieldInputProps): JSX.Element {
  const instance = useRootInstance(otpFieldPrimitive, 'OTPField')
  const item = useCompositeListItem(() => ({ guess: true }))
  // The author's handler first; a `preventDefault()` in it skips the slot's (a `focus`, `blur` or
  // `input` event is not cancelable: upstream's `event.defaultPrevented` check).
  const skippable = (name: 'onFocus' | 'onBlur' | 'onInput' | 'onChange') => (event: Event) => {
    invoke(props[name], event)
    const input = event.currentTarget as HTMLInputElement
    const edit = name === 'onInput' || name === 'onChange'
    if (event.defaultPrevented) {
      ;(event as { preventBaseUIHandler?: () => void }).preventBaseUIHandler?.()
    }
    if (!edit) return
    // Text the slot does not accept leaves the `value` attribute as it was, which Solid does not
    // write again: the input shows its character again, as a controlled input does.
    queueMicrotask(() => {
      const key = item.index()
      const text = instance.part('slot', { key }).evaluate({ key }).attrs.value
      if (text !== undefined && input.value !== text) restoreOTPInput(input, text)
    })
  }
  return usePart(
    instance,
    'slot',
    merge(props, {
      get key() {
        return item.index()
      },
      get ref() {
        return [props.ref, item.ref]
      },
      onFocus: skippable('onFocus'),
      onBlur: skippable('onBlur'),
      onInput: skippable('onInput'),
      onChange: skippable('onChange'),
    }) as never,
    otpFieldTags.slot,
  )
}

export type { OTPFieldInputState }

export interface OTPFieldInputProps
  extends
    PartProps<OTPFieldInputState>,
    Omit<JSX.InputHTMLAttributes<HTMLInputElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace OTPFieldInput {
  export type State = OTPFieldInputState
  export type Props = OTPFieldInputProps
}
