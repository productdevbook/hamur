import { createComponent, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { parts } from './PasswordInputRoot'

/**
 * A button that shows or hides the password. Its name stays "Show password" and `aria-pressed`
 * states whether the password is shown.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Password Input](https://base-ui.com/react/components/password-input)
 */
export function PasswordInputToggle(props: PasswordInputToggleProps): JSX.Element {
  // The type is always `button`, and disabled comes from the Root and the Field.
  return createComponent(
    parts.Toggle,
    omit(props as Record<string, unknown>, 'type', 'disabled', 'form') as never,
  )
}

export interface PasswordInputToggleState {
  /**
   * Whether the password is shown as text.
   */
  visible: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
}

export interface PasswordInputToggleProps
  extends
    PartProps<PasswordInputToggleState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'type' | 'disabled' | 'form'
    > {
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export namespace PasswordInputToggle {
  export type State = PasswordInputToggleState
  export type Props = PasswordInputToggleProps
}
