'use client'
import * as React from 'react'
import type { OverflowListHiddenItem } from '@hamur/ui-core'
import { getOverflowListHiddenItems } from '@hamur/ui-dom/overflow-list'
import { useSelect } from '../../internals/primitive'
import { useOverflowListInstance } from '../root/OverflowListRoot'

const selectSnapshot = (state: { snapshot: unknown }) => state.snapshot

/**
 * Calls its function child once per hidden Item, in DOM order, with `{ value, index }`. Placed
 * inside the app's popup.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Overflow List](https://base-ui.com/react/components/overflow-list)
 */
export function OverflowListHiddenItems(props: OverflowListHiddenItems.Props): React.JSX.Element {
  const { children } = props
  const instance = useOverflowListInstance()
  useSelect(instance, selectSnapshot)
  const entries = getOverflowListHiddenItems(instance.state as never, instance.options as never)

  return (
    <React.Fragment>
      {entries.map((entry) => (
        <React.Fragment key={entry.index}>{children(entry)}</React.Fragment>
      ))}
    </React.Fragment>
  )
}

export type OverflowListHiddenItemsEntry = OverflowListHiddenItem

export interface OverflowListHiddenItemsProps {
  /**
   * Renders one hidden Item: `{ value, index }`, `index` being its place among all Items.
   */
  children: (entry: OverflowListHiddenItemsEntry) => React.ReactNode
}

export namespace OverflowListHiddenItems {
  export type Entry = OverflowListHiddenItemsEntry
  export type Props = OverflowListHiddenItemsProps
}
