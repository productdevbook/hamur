import type { Props } from './props'
import { filterTreeModel } from './tree'
import type { TreeModel, TreeNode } from './tree'
import { stringifyAsLabel } from './value-label'

/** TreeSelect's trigger, value text and filter: the parts of Select and Combobox a tree changes. */

/**
 * The ARIA attributes of the element that opens the tree: a `combobox` whose popup is a `tree`.
 * With an input inside the popup, the trigger still controls the tree.
 */
export function getTreeSelectTriggerAriaProps(options: {
  open: boolean
  treeId: string | undefined
  labelledBy: string | undefined
  disabled: boolean
  readOnly: boolean
  required: boolean
}): Props {
  return {
    role: 'combobox',
    'aria-haspopup': 'tree',
    'aria-expanded': options.open,
    'aria-controls': options.open ? options.treeId : undefined,
    'aria-labelledby': options.labelledBy,
    'aria-disabled': options.disabled || undefined,
    'aria-readonly': options.readOnly || undefined,
    'aria-required': options.required || undefined,
  }
}

/**
 * The text of one selected value: the item's `label`, else a mounted ItemText, else
 * `itemToStringLabel`, else the value itself.
 */
export function getTreeSelectValueLabel(
  value: unknown,
  options: {
    getRegisteredLabel?: ((value: unknown) => string | undefined) | undefined
    itemToStringLabel?: ((item: any) => string) | undefined
  },
): string {
  if (options.itemToStringLabel && value != null) {
    return options.itemToStringLabel(value) ?? ''
  }
  const registered = options.getRegisteredLabel?.(value)
  if (registered != null && registered !== '') {
    return registered
  }
  return stringifyAsLabel(value)
}

/** The selected values as text: one label, or the labels joined by ", " as Select.Value does. */
export function getTreeSelectValueText(
  values: readonly unknown[],
  options: Parameters<typeof getTreeSelectValueLabel>[1],
): string {
  return values.map((value) => getTreeSelectValueLabel(value, options)).join(', ')
}

export interface TreeSelectFilter<Item = any> {
  /** Whether a query applies. */
  active: boolean
  matches: Set<TreeNode<Item>>
  shown: Set<TreeNode<Item>>
  /** Open while the filter applies, on top of `expanded`, which stays as it is. */
  revealed: Set<TreeNode<Item>>
  /** The number of matches, for TreeSelect.Status. */
  count: number
}

/**
 * The filter of TreeSelect.Input over the tree: an item matches when `match(label, query)` holds;
 * shown are the matches and their ancestors, and the ancestors are revealed. An empty query, or
 * `match` `null` (the app filters), shows everything.
 */
export function getTreeSelectFilter<Item>(
  model: TreeModel<Item>,
  query: string,
  match: ((node: TreeNode<Item>, query: string) => boolean) | null,
): TreeSelectFilter<Item> {
  if (query === '' || match == null) {
    return {
      active: false,
      matches: new Set(),
      shown: new Set(model.nodes),
      revealed: new Set(),
      count: model.nodes.length,
    }
  }
  const result = filterTreeModel(model, (node) => match(node, query))
  return {
    active: true,
    matches: result.matches,
    shown: result.shown,
    revealed: new Set(result.revealed),
    count: result.matches.size,
  }
}

/** Whether a press on a selectable item closes the popup: single does, multiple stays open. */
export function shouldTreeSelectCloseOnSelect(options: { multiple: boolean }) {
  return !options.multiple
}
