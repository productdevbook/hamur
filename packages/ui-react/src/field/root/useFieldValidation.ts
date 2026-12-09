import type * as React from 'react'
import type { RegisteredInput, RegisteredInputs } from '@hamur/ui-core'
import type { HTMLProps } from '../../internals/types'

export interface UseFieldValidationReturnValue {
  getValidationProps: (disabled: boolean, props?: HTMLProps) => HTMLProps
  inputRef: React.RefObject<HTMLInputElement | null>
  registeredInputs: RegisteredInputs
  registerInput: (element: HTMLInputElement, registration: RegisteredInput) => void | (() => void)
  getInputControl: () => HTMLElement | null
  commit: (value: unknown) => Promise<void>
  change: (value: unknown, cancelPending?: boolean) => void
}
