import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { ComboboxItem } from '../combobox/ComboboxItem'
import { useSpotlightCommand } from './useSpotlightCommand'
import type { PartProps } from '../internals/primitive-popup'

export interface SpotlightItemState {
  /** Whether the item should ignore user interaction. */
  disabled: boolean
  /** Whether the item is highlighted. */
  highlighted: boolean
}

export interface SpotlightItemProps extends PartProps<SpotlightItemState> {
  /**
   * A click handler that runs the command.
   * It fires when clicking the item with the pointer, as well as when pressing `Enter` with the keyboard if the item is highlighted when the `Input` or `List` element has focus.
   */
  onClick?: ((event: MouseEvent) => void) | undefined
  /**
   * Whether pressing the item closes the spotlight, with the reason `'item-press'`.
   * @default true
   */
  closeOnClick?: boolean | undefined
  /**
   * The index of the item in the list. Improves performance when specified by avoiding the need to calculate the index automatically from the DOM.
   */
  index?: number | undefined
  /**
   * A unique value that identifies this item.
   * @default null
   */
  value?: any
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A command in the list. A press (a click, a tap, or <kbd>Enter</kbd> while it is highlighted)
 * runs its `onClick`, then closes the spotlight.
 * Renders a `<div>` element.
 */
export function SpotlightItem(props: SpotlightItemProps): JSX.Element {
  useSpotlightCommand()
  return createComponent(ComboboxItem, props as never)
}
