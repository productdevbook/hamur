import { getFilter } from '@hamur/ui-dom'
import { AutocompleteRoot, AutocompleteValue } from '../../../../src/autocomplete'
import type { PartDef } from '../../renderer'
import { Combobox } from '../combobox'

/** The Autocomplete's parts are the Combobox's, but for the root and the value. */
export const Autocomplete = {
  Root: {
    kind: 'part',
    directive: AutocompleteRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
      onItemHighlighted: ['itemHighlighted', (event) => [event.value, event.details]],
    },
    noElement: true,
  } satisfies PartDef,
  Value: {
    kind: 'part',
    directive: AutocompleteValue,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  Trigger: Combobox.Trigger,
  Input: Combobox.Input,
  InputGroup: Combobox.InputGroup,
  Icon: Combobox.Icon,
  Clear: Combobox.Clear,
  List: Combobox.List,
  Status: Combobox.Status,
  Portal: Combobox.Portal,
  Backdrop: Combobox.Backdrop,
  Positioner: Combobox.Positioner,
  Popup: Combobox.Popup,
  Arrow: Combobox.Arrow,
  Group: Combobox.Group,
  GroupLabel: Combobox.GroupLabel,
  Item: Combobox.Item,
  Row: Combobox.Row,
  Collection: Combobox.Collection,
  Empty: Combobox.Empty,
  Separator: Combobox.Separator,
  useFilter: getFilter,
  useFilteredItems: Combobox.useFilteredItems,
}

export * as AutocompleteTriggerDataAttributes from '../../../../../../tests/ui-upstream/react/src/autocomplete/trigger/AutocompleteTriggerDataAttributes'
export * as AutocompleteInputDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/input/ComboboxInputDataAttributes'
export * as AutocompleteInputGroupDataAttributes from '../../../../../../tests/ui-upstream/react/src/autocomplete/input-group/AutocompleteInputGroupDataAttributes'
export * as AutocompleteClearDataAttributes from '../../../../../../tests/ui-upstream/react/src/autocomplete/clear/AutocompleteClearDataAttributes'
export * as AutocompleteBackdropDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/backdrop/ComboboxBackdropDataAttributes'
export * as AutocompletePositionerCssVariables from '../../../../../../tests/ui-upstream/react/src/combobox/positioner/ComboboxPositionerCssVars'
export * as AutocompletePositionerDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/positioner/ComboboxPositionerDataAttributes'
export * as AutocompletePopupDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/popup/ComboboxPopupDataAttributes'
export * as AutocompleteArrowDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/arrow/ComboboxArrowDataAttributes'
export * as AutocompleteItemDataAttributes from '../../../../../../tests/ui-upstream/react/src/autocomplete/item/AutocompleteItemDataAttributes'
export * as AutocompleteSeparatorDataAttributes from '../../../../../../tests/ui-upstream/react/src/separator/SeparatorDataAttributes'
