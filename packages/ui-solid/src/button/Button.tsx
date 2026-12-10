import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { buttonPrimitive, buttonTags } from '@hamur/ui-core/button'
import type { ActionDetails, ButtonClickDetails } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

const parts = createParts(buttonPrimitive, buttonTags)

/**
 * A button component that can be used to trigger actions.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Button](https://base-ui.com/react/components/button)
 */
export function Button(props: ButtonProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface ButtonState {
  /**
   * Whether the button should ignore user interaction.
   */
  disabled: boolean
  /** Whether a `clickAction` run is pending. */
  pending?: boolean
  /** The reason the last `clickAction` run failed, until the next click starts. */
  actionError?: unknown
}

export interface ButtonProps
  extends
    PartProps<ButtonState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the button should be focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * An async function run on click, after `onClick`, with the click event and its details, which
   * carry a `signal`. While its promise is pending, the button has `data-pending` and
   * `aria-disabled`, ignores further clicks and stays focusable.
   */
  clickAction?:
    | ((event: Event, eventDetails: ActionDetails<ButtonClickDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `clickAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?: ((error: unknown, eventDetails: ButtonClickDetails) => void) | undefined
}

export namespace Button {
  export type State = ButtonState
  export type Props = ButtonProps
}
