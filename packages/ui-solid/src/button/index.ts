import { enableActions } from '@hamur/ui-core/action'

enableActions()

export { Button } from './Button'
export type { ButtonProps, ButtonState } from './Button'

export const ButtonDataAttributes = {
  /** Present when the button is disabled. */
  disabled: 'data-disabled',
} as const
