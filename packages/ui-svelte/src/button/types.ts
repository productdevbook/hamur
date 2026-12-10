import type { ButtonState } from '@hamur/ui-core'
import type { HTMLButtonAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export type { ButtonState }

export interface ButtonProps extends PartProps<ButtonState> {
  /**
   * Whether the button should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the button should be focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the rendered element is a native `<button>`. Set to `false` when `render` is not one.
   * @default true
   */
  nativeButton?: boolean | undefined
  /** The native button's `type`, such as `'submit'` in a form. */
  type?: HTMLButtonAttributes['type']
}

export type ButtonRootProps = ButtonProps
