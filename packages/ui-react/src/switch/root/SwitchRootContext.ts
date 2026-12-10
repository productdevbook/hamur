'use client'
import * as React from 'react'
import { switchPrimitive } from '@hamur/ui-dom/switch'
import { instanceContext, usePrimitive } from '../../internals/primitive'
import type { SwitchRootState } from './SwitchRoot'

export type SwitchRootContext = SwitchRootState

/** Upstream's `Switch.Thumb` test renders the thumb in a context holding a state: an instance. */
export const SwitchRootContext = {
  Provider(props: { value: SwitchRootState; children?: React.ReactNode }) {
    const { checked, disabled, readOnly, required } = props.value
    const instance = usePrimitive(switchPrimitive, { checked, disabled, readOnly, required })
    const { Provider } = instanceContext(switchPrimitive)
    return React.createElement(Provider, { value: instance }, props.children)
  },
}
