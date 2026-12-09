import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useComboboxChipContext, useComboboxInstance } from './store'

export interface ComboboxChipRemoveState {
  disabled: boolean
}

export interface ComboboxChipRemoveProps extends PartProps<ComboboxChipRemoveState> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  [attribute: string]: any
}

/**
 * A button to remove a chip.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxChipRemove(props: ComboboxChipRemoveProps): JSX.Element {
  useComboboxChipContext()
  return usePart(
    useComboboxInstance(),
    'chipRemove',
    merge(props, { partKey: createUniqueId() }) as UsePartProps,
    'button',
  )
}
