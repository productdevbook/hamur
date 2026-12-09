import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { CHIP_CONTEXT, ComboboxChipContext, useComboboxInstance } from './store'

export interface ComboboxChipState {
  disabled: boolean
}

export interface ComboboxChipProps extends PartProps<ComboboxChipState> {
  [attribute: string]: any
}

/**
 * An individual chip that represents a value in a multiselectable input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxChip(props: ComboboxChipProps): JSX.Element {
  const instance = useComboboxInstance()
  return createComponent(ComboboxChipContext, {
    value: CHIP_CONTEXT,
    get children() {
      return usePart(
        instance,
        'chip',
        merge(props, { partKey: createUniqueId() }) as UsePartProps,
        'div',
      )
    },
  })
}
