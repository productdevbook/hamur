import type { ActionDetails, ButtonClickDetails, ButtonState } from '@hamur/ui-core'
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
  /**
   * An async function run on click, after `onclick`, with the click event and its details, which
   * carry a `signal`. While its promise is pending, the button has `data-pending` and
   * `aria-disabled`, ignores further clicks and stays focusable.
   */
  clickAction?: ((event: Event, details: ActionDetails<ButtonClickDetails>) => unknown) | undefined
  /** Called with the reason when `clickAction` fails. Without it, the error is reported with `reportError`. */
  onActionError?: ((error: unknown, details: ButtonClickDetails) => void) | undefined
}

export type ButtonRootProps = ButtonProps
