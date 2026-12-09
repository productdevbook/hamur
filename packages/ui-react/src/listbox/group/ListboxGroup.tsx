'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useListboxInstance } from '../root/ListboxRoot'
import { ListboxGroupContext } from './ListboxGroupContext'

/**
 * Groups related listbox items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Listbox](https://base-ui.com/react/components/listbox)
 */
export function ListboxGroup(props: ListboxGroup.Props & React.RefAttributes<HTMLDivElement>) {
  const instance = useListboxInstance()
  const [labelId, setLabelId] = React.useState<string | undefined>()
  const element = usePart(instance, 'group', { ...props, labelId }, 'div')
  return <ListboxGroupContext.Provider value={setLabelId}>{element}</ListboxGroupContext.Provider>
}

export interface ListboxGroupState {}

export interface ListboxGroupProps extends BaseUIComponentProps<'div', ListboxGroupState> {}

export namespace ListboxGroup {
  export type State = ListboxGroupState
  export type Props = ListboxGroupProps
}
