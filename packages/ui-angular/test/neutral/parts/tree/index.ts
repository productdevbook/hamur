import {
  TreeEmpty,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
  TreeRoot,
} from '../../../../src/tree'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

/** The outputs Tree.Root and TreeSelect.Root share. */
export const TREE_OUTPUTS: PartDef['outputs'] = {
  onValueChange: ['valueChange', (event) => [event.value, event.details]],
  onExpandedChange: ['expandedChange', (event) => [event.value, event.details]],
  onLoadChildrenError: ['loadChildrenError', (event) => [event.item, event.error]],
  onItemMove: ['itemMove', (event) => [event.move, event.details]],
  onItemHighlighted: ['itemHighlighted', (event) => [event.value, event.details]],
  onHighlightChange: ['highlightChange', (value) => [value]],
}

/** The item parts, which TreeSelect shares. */
export const TREE_ITEM_PARTS = {
  Item: part(TreeItem, 'div'),
  ItemContent: part(TreeItemContent, 'div'),
  ItemToggle: part(TreeItemToggle, 'span'),
  ItemIndicator: part(TreeItemIndicator, 'span'),
  ItemText: part(TreeItemText, 'span'),
  Group: part(TreeGroup, 'div'),
}

export const Tree = {
  Root: part(TreeRoot, 'div', TREE_OUTPUTS),
  ...TREE_ITEM_PARTS,
  Empty: part(TreeEmpty, 'div'),
}
