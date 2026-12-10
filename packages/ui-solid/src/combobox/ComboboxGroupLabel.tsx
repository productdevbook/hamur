import { createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { watchPre } from '../internals/popups/effects'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useComboboxGroupContext, useComboboxInstance } from './store'

export interface ComboboxGroupLabelState {}

export interface ComboboxGroupLabelProps extends PartProps<ComboboxGroupLabelState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxGroupLabel(props: ComboboxGroupLabelProps): JSX.Element {
  const instance = useComboboxInstance()
  const id = useBaseUiId(() => props.id)
  const group = useComboboxGroupContext()
  watchPre(
    id,
    (value) => {
      group.setLabelId(value)
      return () => group.setLabelId((current) => (current === value ? undefined : current))
    },
    { immediate: true },
  )
  return usePart(
    instance,
    'groupLabel',
    merge(props, {
      partKey: createUniqueId(),
      get id() {
        return id()
      },
    }) as UsePartProps,
    'div',
  )
}
