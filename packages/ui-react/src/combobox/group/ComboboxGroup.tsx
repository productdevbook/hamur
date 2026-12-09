'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import { useComboboxInstance } from '../root/useComboboxInstance'
import { GroupCollectionContext } from '../collection/GroupCollectionContext'
import { ComboboxGroupContext } from './ComboboxGroupContext'

/**
 * Groups related items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxGroup(props: ComboboxGroup.Props & React.RefAttributes<HTMLDivElement>) {
  const { items, ...rest } = props
  const [labelId, setLabelId] = React.useState<string | undefined>()
  const context = React.useMemo(() => ({ setLabelId }), [])
  const element = usePart(
    useComboboxInstance(),
    'group',
    { ...rest, labelId, partKey: React.useId() },
    'div',
  )
  return (
    <ComboboxGroupContext.Provider value={context}>
      <GroupCollectionContext.Provider value={items ?? null}>
        {element}
      </GroupCollectionContext.Provider>
    </ComboboxGroupContext.Provider>
  )
}

export interface ComboboxGroupState {}

export interface ComboboxGroupProps extends BaseUIComponentProps<'div', ComboboxGroupState> {
  /**
   * Items to be rendered within this group.
   * When provided, child `Collection` components will use these items.
   */
  items?: readonly any[] | undefined
}

export namespace ComboboxGroup {
  export type State = ComboboxGroupState
  export type Props = ComboboxGroupProps
}
