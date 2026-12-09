'use client'
import * as React from 'react'
import { useComboboxDerivedItemsContext } from '../root/ComboboxRootContext'
import { GroupCollectionContext } from './GroupCollectionContext'

/**
 * Renders filtered list items.
 * Doesn't render its own HTML element.
 *
 * If rendering a flat list, pass a function child to the `List` component instead, which implicitly wraps it.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxCollection(props: ComboboxCollection.Props): React.JSX.Element {
  const { filteredItems } = useComboboxDerivedItemsContext()
  const group = React.useContext(GroupCollectionContext)
  return <React.Fragment>{(group ?? filteredItems).map(props.children)}</React.Fragment>
}

export interface ComboboxCollectionState {}

export interface ComboboxCollectionProps {
  children: (item: any, index: number) => React.ReactNode
}

export namespace ComboboxCollection {
  export type State = ComboboxCollectionState
  export type Props = ComboboxCollectionProps
}
