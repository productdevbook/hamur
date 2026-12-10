import { TreeGroup } from './TreeGroup'
import {
  TreeEmpty,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
  TreeRoot,
} from './parts'

export {
  TreeEmpty,
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
  TreeRoot,
}
export type { TreeGroupState } from './TreeGroup'
export type {
  TreeItemContentState,
  TreeItemIndicatorState,
  TreeItemState,
  TreeItemTextState,
  TreeItemToggleState,
  TreeRootState,
} from './parts'
export type { TreeItemContext } from './treeParts'
export * from './types'

/** Every part of the tree, for `imports: [Tree]`. */
export const Tree = [
  TreeRoot,
  TreeItem,
  TreeItemContent,
  TreeItemToggle,
  TreeItemIndicator,
  TreeItemText,
  TreeGroup,
  TreeEmpty,
] as const
