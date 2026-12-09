import type { ComboboxStore } from '../store'

export { getChipNavigationKeys, getIndexAfterChipRemoval } from '@hamur/ui-core'

/**
 * Commits the highlighted item by clicking it, tagging the originating event so the item's
 * handler can attribute the selection to it.
 */
export function clickHighlightedItem(
  store: ComboboxStore,
  activeIndex: number,
  nativeEvent: KeyboardEvent,
) {
  const listItem = store.context.listRef.current[activeIndex]
  if (listItem) {
    store.context.selectionEventRef.current = nativeEvent
    listItem.click()
    store.context.selectionEventRef.current = null
  }
}
