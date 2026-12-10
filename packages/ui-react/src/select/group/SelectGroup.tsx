'use client'
import * as React from 'react'
import { usePart } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useSelectInstance } from '../root/useSelectInstance'
import { SelectGroupContext } from './SelectGroupContext'

/**
 * Groups related select items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Select](https://base-ui.com/react/components/select)
 */
export function SelectGroup(props: SelectGroup.Props & React.RefAttributes<HTMLDivElement>) {
  const [labelId, setLabelId] = React.useState<string | undefined>()
  const element = usePart(useSelectInstance(), 'group', { ...props, labelId }, 'div')
  return <SelectGroupContext.Provider value={setLabelId}>{element}</SelectGroupContext.Provider>
}

export interface SelectGroupState {}

export interface SelectGroupProps extends BaseUIComponentProps<'div', SelectGroupState> {}

export namespace SelectGroup {
  export type State = SelectGroupState
  export type Props = SelectGroupProps
}
