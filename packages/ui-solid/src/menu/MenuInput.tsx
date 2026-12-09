import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMenuFilterInstance } from './parts'

export interface MenuInputState {
  /** Whether the input shows its focus ring. */
  highlighted: boolean
}

export interface MenuInputProps extends PartProps<MenuInputState> {
  id?: string | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  [attribute: string]: any
}

/**
 * A search field that filters the menu items.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuInput(props: MenuInputProps): JSX.Element {
  return usePart(useMenuFilterInstance('Input'), 'input', props as UsePartProps, 'input')
}
