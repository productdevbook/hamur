'use client'
import type * as React from 'react'
import { numberFieldPrimitive, numberFieldTags } from '@hamur/ui-dom/number-field'
import { instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { NumberFieldRootState } from '../root/NumberFieldRoot'
import type { BaseUIComponentProps, BaseUIEvent } from '../../internals/types'

type FocusHandler = ((event: BaseUIEvent<React.FocusEvent<HTMLInputElement>>) => void) | undefined

// Focus and blur are not cancelable; a handler's `preventDefault()` still skips the field's.
const skipWhenPrevented = (handler: FocusHandler) =>
  handler &&
  ((event: BaseUIEvent<React.FocusEvent<HTMLInputElement>>) => {
    handler(event)
    if (event.defaultPrevented) event.preventBaseUIHandler()
  })

/**
 * The native input control in the number field.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Number Field](https://base-ui.com/react/components/number-field)
 */
export function NumberFieldInput(componentProps: NumberFieldInput.Props) {
  const instance = useRootInstance(instanceContext(numberFieldPrimitive), 'NumberField')
  return usePart(
    instance,
    'control',
    {
      ...componentProps,
      onFocus: skipWhenPrevented(componentProps.onFocus),
      onBlur: skipWhenPrevented(componentProps.onBlur),
      suppressHydrationWarning: true,
    },
    numberFieldTags.control,
  )
}

export interface NumberFieldInputState extends NumberFieldRootState {}

export interface NumberFieldInputProps extends BaseUIComponentProps<
  'input',
  NumberFieldInputState,
  React.ComponentPropsWithRef<'input'>
> {
  /**
   * A user-friendly description of the input's role for assistive tech. This is a role
   * description, not an accessible name — use `Field.Label` or `aria-label` to name the control.
   * @default 'Number field'
   */
  'aria-roledescription'?: React.AriaAttributes['aria-roledescription'] | undefined
}

export namespace NumberFieldInput {
  export type State = NumberFieldInputState
  export type Props = NumberFieldInputProps
}
