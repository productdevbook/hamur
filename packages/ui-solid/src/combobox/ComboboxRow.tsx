import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import {
  CollectionIndexContext,
  ComboboxRowContext,
  ROW_CONTEXT,
  useComboboxInstance,
} from './store'

export interface ComboboxRowState {}

export interface ComboboxRowProps extends PartProps<ComboboxRowState> {
  [attribute: string]: any
}

/**
 * Displays a single row of items in a grid list.
 * Enable `grid` on the root component to turn the listbox into a grid.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxRow(props: ComboboxRowProps): JSX.Element {
  const instance = useComboboxInstance()
  // The items of a row are not the collection's items: their indices are their own.
  return createComponent(ComboboxRowContext, {
    value: ROW_CONTEXT,
    get children() {
      return createComponent(CollectionIndexContext, {
        value: null as never,
        get children() {
          return usePart(
            instance,
            'row',
            merge(props, { partKey: createUniqueId() }) as UsePartProps,
            'div',
          )
        },
      })
    },
  })
}
