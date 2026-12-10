'use client'
import type * as React from 'react'
import { otpFieldPrimitive } from '@hamur/ui-dom/otp-field'
import { useCompositeListItem } from '../../internals/composite/list/useCompositeListItem'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps, MaybeBaseUIEvent } from '../../internals/types'
import type { OTPFieldRootState } from '../root/OTPFieldRoot'

type Handler = ((event: any) => void) | undefined

const Context = instanceContext(otpFieldPrimitive)

// A `focus`, `blur` or `input` event is not cancelable: `preventDefault()` in the author's handler
// skips the slot's, as upstream's `event.defaultPrevented` check did.
const preventable = (handler: Handler, run?: Handler) => (event: any) => {
  handler?.(event)
  run?.(event)
  if (event.defaultPrevented) event.preventBaseUIHandler?.()
}

/**
 * An individual OTP character input.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI OTP Field](https://base-ui.com/react/components/otp-field)
 */
export function OTPFieldInput(componentProps: OTPFieldInput.Props) {
  const instance = useRootInstance(Context, 'OTPField')
  const { ref: listItemRef, index } = useCompositeListItem({ guess: true })
  const { ref, onFocus, onBlur, onInput, onChange, ...rest } = componentProps
  return usePart(
    instance,
    'slot',
    {
      ...rest,
      partKey: index,
      ref: [ref, listItemRef],
      // Only with the author's handler: the slot's own then runs after React's `focusin`.
      onFocus: onFocus && preventable(onFocus),
      onBlur: onBlur && preventable(onBlur),
      // React's `onChange` is the text's `input` event too: the author's runs before the commit.
      onInput: preventable(onInput, onChange),
      // The slot's `change` is the native one; React's `onChange` on a typed `input` must not
      // dispatch a `change` an earlier blur left pending.
      onChange: preventable((event: MaybeBaseUIEvent<React.ChangeEvent>) => {
        if (event.nativeEvent.type !== 'input') onChange?.(event as never)
        else event.preventBaseUIHandler?.()
      }),
    },
    'input',
  )
}

export interface OTPFieldInputState extends Omit<OTPFieldRootState, 'filled' | 'value'> {
  /**
   * Whether this input contains a character.
   */
  filled: boolean
  /**
   * The input index.
   */
  index: number
  /**
   * The character rendered in this slot.
   */
  value: string
}

export interface OTPFieldInputProps extends BaseUIComponentProps<
  'input',
  OTPFieldInputState,
  React.ComponentPropsWithRef<'input'>
> {}

export namespace OTPFieldInput {
  export type State = OTPFieldInputState
  export type Props = OTPFieldInputProps
}
