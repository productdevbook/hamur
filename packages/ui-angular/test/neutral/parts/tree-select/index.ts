import {
  TreeSelectArrow,
  TreeSelectBackdrop,
  TreeSelectClear,
  TreeSelectEmpty,
  TreeSelectIcon,
  TreeSelectInput,
  TreeSelectPopup,
  TreeSelectPositioner,
  TreeSelectRoot,
  TreeSelectStatus,
  TreeSelectTree,
  TreeSelectTrigger,
  TreeSelectValue,
  TreeSelectPortal,
} from '../../../../src/tree-select'
import type { PartDef } from '../../renderer'
import { popoverBasedPortal } from '../popover/based'
import { TREE_ITEM_PARTS, TREE_OUTPUTS } from '../tree'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const TreeSelect = {
  Root: {
    ...part(TreeSelectRoot, 'div', {
      ...TREE_OUTPUTS,
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
      onInputValueChange: ['inputValueChange', (event) => [event.value, event.details]],
    }),
    noElement: true,
  } satisfies PartDef,
  Trigger: part(TreeSelectTrigger, 'button'),
  Value: part(TreeSelectValue, 'span'),
  Icon: part(TreeSelectIcon, 'span'),
  Clear: part(TreeSelectClear, 'button'),
  Portal: popoverBasedPortal(TreeSelectPortal, 'hamurTreeSelectPortal', 'TreeSelect'),
  Backdrop: part(TreeSelectBackdrop, 'div'),
  Positioner: part(TreeSelectPositioner, 'div'),
  Popup: part(TreeSelectPopup, 'div'),
  Arrow: part(TreeSelectArrow, 'div'),
  Input: part(TreeSelectInput, 'input'),
  Tree: part(TreeSelectTree, 'div'),
  ...TREE_ITEM_PARTS,
  Empty: part(TreeSelectEmpty, 'div'),
  Status: part(TreeSelectStatus, 'div'),
}
