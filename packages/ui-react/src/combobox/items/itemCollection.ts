export { findCollectionItem } from '@hamur/ui-core'

/**
 * An opaque collection created by `createItems()`.
 *
 * It carries the source item and derived value types so the root can infer the list item and
 * selection value types.
 *
 * Pass it directly to the root's `items` prop; it has no public members.
 */
export declare class ComboboxItemCollection<in out Item, Value = Item> {
  private constructor()
  private readonly __itemCollectionBrand: (item: Item) => Value
}

export type { ItemCollection } from '@hamur/ui-core'
