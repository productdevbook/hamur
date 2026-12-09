import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { togglePrimitive, toggleTags } from '@hamur/ui-core/toggle'
import type { ChangeEventDetails as CoreChangeEventDetails, ToggleState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'
import { toggleParent } from './toggleParent'

const parts = createParts(togglePrimitive, toggleTags, toggleParent)

/**
 * A two-state button that can be on or off.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Toggle](https://base-ui.com/react/components/toggle)
 */
export function Toggle<Value extends string>(props: ToggleProps<Value>): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export type { ToggleState }

export interface ToggleProps<Value extends string = string>
  extends
    PartProps<ToggleState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'value'
    > {
  /**
   * Whether the toggle button is currently pressed.
   * This is the controlled counterpart of `defaultPressed`.
   */
  pressed?: boolean | undefined
  /**
   * Whether the toggle button is currently pressed.
   * This is the uncontrolled counterpart of `pressed`.
   * @default false
   */
  defaultPressed?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Callback fired when the pressed state is changed.
   */
  onPressedChange?: ((pressed: boolean, eventDetails: ToggleChangeEventDetails) => void) | undefined
  /**
   * A unique string that identifies the toggle when used
   * inside a toggle group.
   */
  value?: Value | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop. Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
}

export type ToggleChangeEventReason = 'none'

export type ToggleChangeEventDetails = CoreChangeEventDetails<ToggleChangeEventReason>

export namespace Toggle {
  export type State = ToggleState
  export type Props<TValue extends string = string> = ToggleProps<TValue>
  export type ChangeEventReason = ToggleChangeEventReason
  export type ChangeEventDetails = ToggleChangeEventDetails
}
