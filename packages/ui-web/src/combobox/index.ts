import { comboboxKind, comboboxPrimitive, comboboxTags } from '@hamur/ui-dom/combobox-primitive'
import { createComboboxItems, defineCombobox, useComboboxFilter } from '../internals/combobox'
import { ELEMENT_PREFIX } from '../internals/prefix'
import type { Elements } from '../internals/primitive'
import { enableActions } from '@hamur/ui-core/action'

enableActions()

type Parts = Elements<typeof comboboxPrimitive, typeof comboboxTags>

const parts: Parts = defineCombobox(
  comboboxPrimitive,
  comboboxTags,
  comboboxKind,
  `${ELEMENT_PREFIX}-combobox`,
)

/** An input with a popup of options to pick from: `<hamur-combobox>` and its parts. */
export const Combobox: Pick<
  Parts,
  | 'Root'
  | 'Label'
  | 'Value'
  | 'Input'
  | 'InputGroup'
  | 'Trigger'
  | 'List'
  | 'Status'
  | 'Portal'
  | 'Backdrop'
  | 'Positioner'
  | 'Popup'
  | 'Arrow'
  | 'Icon'
  | 'Group'
  | 'GroupLabel'
  | 'Item'
  | 'ItemIndicator'
  | 'Chips'
  | 'Chip'
  | 'ChipRemove'
  | 'Row'
  | 'Empty'
  | 'Clear'
  | 'Separator'
> & {
  useFilter: typeof useComboboxFilter
  createItems: typeof createComboboxItems
} = {
  Root: parts.Root,
  Label: parts.Label,
  Value: parts.Value,
  Input: parts.Input,
  InputGroup: parts.InputGroup,
  Trigger: parts.Trigger,
  List: parts.List,
  Status: parts.Status,
  Portal: parts.Portal,
  Backdrop: parts.Backdrop,
  Positioner: parts.Positioner,
  Popup: parts.Popup,
  Arrow: parts.Arrow,
  Icon: parts.Icon,
  Group: parts.Group,
  GroupLabel: parts.GroupLabel,
  Item: parts.Item,
  ItemIndicator: parts.ItemIndicator,
  Chips: parts.Chips,
  Chip: parts.Chip,
  ChipRemove: parts.ChipRemove,
  Row: parts.Row,
  Empty: parts.Empty,
  Clear: parts.Clear,
  Separator: parts.Separator,
  useFilter: useComboboxFilter,
  createItems: createComboboxItems,
}

export const ComboboxSeparatorDataAttributes = { orientation: 'data-orientation' } as const
