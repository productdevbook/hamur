import {
  autocompleteKind,
  autocompletePrimitive,
  autocompleteTags,
} from '@hamur/ui-dom/autocomplete'
import { getFilter } from '@hamur/ui-dom'
import { defineCombobox } from '../internals/combobox'
import { ELEMENT_PREFIX } from '../internals/prefix'

const parts = defineCombobox(
  autocompletePrimitive,
  autocompleteTags,
  autocompleteKind,
  `${ELEMENT_PREFIX}-autocomplete`,
)

/** An input that suggests options as you type: `<hamur-autocomplete>` and its parts. */
export const Autocomplete = {
  Root: parts.Root,
  Value: parts.Value,
  Trigger: parts.Trigger,
  Input: parts.Input,
  InputGroup: parts.InputGroup,
  Icon: parts.Icon,
  Clear: parts.Clear,
  List: parts.List,
  Status: parts.Status,
  Portal: parts.Portal,
  Backdrop: parts.Backdrop,
  Positioner: parts.Positioner,
  Popup: parts.Popup,
  Arrow: parts.Arrow,
  Group: parts.Group,
  GroupLabel: parts.GroupLabel,
  Item: parts.Item,
  Row: parts.Row,
  Empty: parts.Empty,
  Separator: parts.Separator,
  useFilter: getFilter,
}

export const AutocompleteSeparatorDataAttributes = { orientation: 'data-orientation' } as const
