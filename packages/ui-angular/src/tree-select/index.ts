import {
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
} from '../tree'
import {
  TreeSelectArrow,
  TreeSelectBackdrop,
  TreeSelectPopup,
  TreeSelectPortal,
  TreeSelectPositioner,
  TreeSelectTrigger,
} from './TreeSelectPopoverParts'
import {
  TreeSelectClear,
  TreeSelectEmpty,
  TreeSelectIcon,
  TreeSelectInput,
  TreeSelectRoot,
  TreeSelectStatus,
  TreeSelectTree,
  TreeSelectValue,
} from './parts'

export * from './types'
export {
  TreeSelectArrow,
  TreeSelectBackdrop,
  TreeSelectPopup,
  TreeSelectPortal,
  TreeSelectPositioner,
  TreeSelectTrigger,
} from './TreeSelectPopoverParts'
export {
  TreeSelectClear,
  TreeSelectEmpty,
  TreeSelectIcon,
  TreeSelectInput,
  TreeSelectRoot,
  TreeSelectStatus,
  TreeSelectTree,
  TreeSelectValue,
} from './parts'
export type {
  TreeSelectClearState,
  TreeSelectEmptyState,
  TreeSelectIconState,
  TreeSelectInputState,
  TreeSelectStatusState,
  TreeSelectTreeState,
  TreeSelectValueState,
} from './parts'
export {
  TreeGroup,
  TreeItem,
  TreeItemContent,
  TreeItemIndicator,
  TreeItemText,
  TreeItemToggle,
} from '../tree'

/** Every part of the tree select, for `imports: [TreeSelect]`. */
export const TreeSelect = [
  TreeSelectRoot,
  TreeSelectTrigger,
  TreeSelectValue,
  TreeSelectIcon,
  TreeSelectClear,
  TreeSelectPortal,
  TreeSelectBackdrop,
  TreeSelectPositioner,
  TreeSelectPopup,
  TreeSelectArrow,
  TreeSelectInput,
  TreeSelectTree,
  TreeItem,
  TreeItemContent,
  TreeItemToggle,
  TreeItemIndicator,
  TreeItemText,
  TreeGroup,
  TreeSelectEmpty,
  TreeSelectStatus,
] as const
