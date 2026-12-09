import { createComponent, createMemo, For, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  CollectionIndexContext,
  useComboboxDerivedItemsContext,
  useGroupCollectionContext,
} from './store'

export interface ComboboxCollectionProps {
  children: (item: any, index: number) => JSX.Element
}

/**
 * Renders filtered list items.
 * Doesn't render its own HTML element.
 *
 * If rendering a flat list, pass a function child to the `List` component instead, which implicitly wraps it.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxCollection(props: ComboboxCollectionProps): JSX.Element {
  const derivedItems = useComboboxDerivedItemsContext()
  const groupContext = useGroupCollectionContext()
  const items = createMemo<readonly any[]>(
    () => groupContext?.items ?? derivedItems.value.filteredItems,
  )

  // Each item keeps its element while the filter changes, as upstream's keyed items do: the
  // template is called once per item. A number cannot follow the item's index, so an item whose
  // `index` prop is the index it was handed reads the current one from the context.
  return createComponent(For, {
    get each() {
      return items()
    },
    children: (item: any, index: () => number) => {
      const initial = untrack(index)
      return createComponent(CollectionIndexContext, {
        value: { initial, index },
        get children() {
          return untrack(() => props.children(item, initial))
        },
      })
    },
  } as never)
}
