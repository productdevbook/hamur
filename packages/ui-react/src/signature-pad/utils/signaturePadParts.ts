'use client'
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { signaturePadPrimitive } from '@hamur/ui-dom/signature-pad'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { detachedInstance, instanceContext, memo, usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'

const RootContext = instanceContext(signaturePadPrimitive)

// The instance of parts outside a Root: they do nothing, and warn once bound.
const outside = memo((primitive: typeof signaturePadPrimitive): AnyInstance => {
  const instance = detachedInstance(primitive)
  instance.update({ outside: true } as never)
  return instance as AnyInstance
})

/** The instance of the Root the part is placed within, else the one of parts outside a Root. */
export const useSignaturePadInstance = () =>
  React.useContext(RootContext) ?? outside(signaturePadPrimitive)

export interface SignaturePadButtonState {
  /**
   * Whether there is nothing to clear, undo or redo, or the pad is disabled or read-only.
   */
  disabled: boolean
}

export interface SignaturePadButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SignaturePadButtonState> {
  /**
   * Whether the button stays focusable while unavailable, so focus stays on it after a press.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

/**
 * Clear, Undo and Redo: a button named by `labels` and the Field label ("Clear Signature"),
 * `aria-disabled` while it has nothing to do.
 */
export function createSignaturePadButton(slot: 'clear' | 'undo' | 'redo') {
  return function SignaturePadButton(props: UsePartProps) {
    return usePart(useSignaturePadInstance(), slot, props, 'button')
  }
}
