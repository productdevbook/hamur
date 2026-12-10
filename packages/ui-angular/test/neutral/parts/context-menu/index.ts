import { ContextMenuRoot, ContextMenuTrigger } from '../../../../src/context-menu'
import type { PartDef } from '../../renderer'
import { Menu } from '../menu'

export const ContextMenu = {
  Root: {
    kind: 'part',
    directive: ContextMenuRoot,
    tag: 'div',
    outputs: Menu.Root.outputs,
    noElement: true,
  } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: ContextMenuTrigger,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Backdrop: Menu.Backdrop,
  Portal: Menu.Portal,
  Positioner: Menu.Positioner,
  Popup: Menu.Popup,
  Arrow: Menu.Arrow,
  Group: Menu.Group,
  GroupLabel: Menu.GroupLabel,
  Item: Menu.Item,
  CheckboxItem: Menu.CheckboxItem,
  CheckboxItemIndicator: Menu.CheckboxItemIndicator,
  LinkItem: Menu.LinkItem,
  RadioGroup: Menu.RadioGroup,
  RadioItem: Menu.RadioItem,
  RadioItemIndicator: Menu.RadioItemIndicator,
  SubmenuRoot: Menu.SubmenuRoot,
  SubmenuTrigger: Menu.SubmenuTrigger,
  Separator: Menu.Separator,
}
