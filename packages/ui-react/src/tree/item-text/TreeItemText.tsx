'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreeItemPart } from '../root/TreeRoot'

/**
 * The text of an item: what typeahead matches and what TreeSelect.Value shows.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeItemText(props: TreeItemText.Props & React.RefAttributes<HTMLSpanElement>) {
  return useTreeItemPart('itemText', props, 'span')
}

export interface TreeItemTextState {}

export interface TreeItemTextProps extends BaseUIComponentProps<'span', TreeItemTextState> {}

export namespace TreeItemText {
  export type State = TreeItemTextState
  export type Props = TreeItemTextProps
}
