import { For } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { OverflowListHiddenItem } from '@hamur/ui-core'
import { getOverflowListHiddenItems } from '@hamur/ui-dom/overflow-list'
import { useSelect } from '../internals/primitive'
import { useOverflowListInstance } from './OverflowListRoot'

/**
 * Calls its function child once per hidden Item, in DOM order, with `{ value, index }`. Placed
 * inside the app's popup.
 * Doesn't render its own HTML element.
 *
 * Documentation: [Base UI Overflow List](https://base-ui.com/react/components/overflow-list)
 */
export function OverflowListHiddenItems(props: OverflowListHiddenItemsProps): JSX.Element {
  const entries = useSelect(useOverflowListInstance(), getOverflowListHiddenItems)
  return (
    <For each={entries()} keyed={false}>
      {(entry) => <>{props.children(entry())}</>}
    </For>
  )
}

export type OverflowListHiddenItemsEntry = OverflowListHiddenItem

export interface OverflowListHiddenItemsProps {
  /**
   * Renders one hidden Item: `{ value, index }`, `index` being its place among all Items.
   */
  children: (entry: OverflowListHiddenItemsEntry) => JSX.Element
}

export namespace OverflowListHiddenItems {
  export type Entry = OverflowListHiddenItemsEntry
  export type Props = OverflowListHiddenItemsProps
}
