import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { watchPre } from '../internals/popups/effects'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useSelectGroupContext, useSelectInstance } from './store'

export interface SelectGroupLabelState {}

export interface SelectGroupLabelProps extends PartProps<SelectGroupLabelState> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectGroupLabel(props: SelectGroupLabelProps): JSX.Element {
  const instance = useSelectInstance()
  const id = useBaseUiId(() => props.id)
  const group = useSelectGroupContext()
  watchPre(
    id,
    (value) => {
      group.register(value)
      return () => group.register((current) => (current === value ? undefined : current))
    },
    { immediate: true },
  )
  return usePart(
    instance,
    'groupLabel',
    merge(props, {
      get id() {
        return id()
      },
    }) as UsePartProps,
    'div',
  )
}
