import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMenuFilterInstance } from './parts'

export interface MenuClearState {
  /** Whether the component should ignore user interaction. */
  disabled: boolean
}

export interface MenuClearProps extends PartProps<MenuClearState> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop.
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button that clears the input text.
 * Renders a `<button>` element when the input has text.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuClear(props: MenuClearProps): JSX.Element {
  return usePart(useMenuFilterInstance('Clear'), 'clear', props as UsePartProps, 'button')
}
