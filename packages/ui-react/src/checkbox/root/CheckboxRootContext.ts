'use client'
import * as React from 'react'
import { checkboxPrimitive } from '@hamur/ui-dom/checkbox'
import { instanceContext, usePrimitive } from '../../internals/primitive'
import type { CheckboxRootState } from './CheckboxRoot'

export type CheckboxRootContext = CheckboxRootState

/** Upstream's `Checkbox.Indicator` test renders the indicator in a context holding a state: an instance. */
export const CheckboxRootContext = {
  Provider(props: { value: CheckboxRootState; children?: React.ReactNode }) {
    const { checked, disabled, readOnly, required, indeterminate } = props.value
    const instance = usePrimitive(checkboxPrimitive, {
      checked,
      disabled,
      readOnly,
      required,
      indeterminate,
    })
    const { Provider } = instanceContext(checkboxPrimitive)
    return React.createElement(Provider, { value: instance }, props.children)
  },
}
