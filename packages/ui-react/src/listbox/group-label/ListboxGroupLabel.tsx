'use client'
import * as React from 'react'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { useListboxInstance } from '../root/ListboxRoot'
import { ListboxGroupContext } from '../group/ListboxGroupContext'

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxGroupLabel(
  props: ListboxGroupLabel.Props & React.RefAttributes<HTMLDivElement>,
) {
  const instance = useListboxInstance()
  const setLabelId = React.useContext(ListboxGroupContext)
  if (!setLabelId) {
    throw new Error(
      'Base UI: ListboxGroupContext is missing. ListboxGroup parts must be placed within <Listbox.Group>.',
    )
  }
  const id = useBaseUiId(props.id)
  useIsoLayoutEffect(() => {
    setLabelId(id)
    return () => setLabelId((current) => (current === id ? undefined : current))
  }, [id, setLabelId])
  return usePart(instance, 'groupLabel', { ...props, id }, 'div')
}

export interface ListboxGroupLabelState {}

export interface ListboxGroupLabelProps extends BaseUIComponentProps<
  'div',
  ListboxGroupLabelState
> {}

export namespace ListboxGroupLabel {
  export type State = ListboxGroupLabelState
  export type Props = ListboxGroupLabelProps
}
