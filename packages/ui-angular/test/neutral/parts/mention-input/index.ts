import { MentionInputInput, MentionInputRoot } from '../../../../src/mention-input'
import type { PartDef } from '../../renderer'
import { MentionInputCombobox as Combobox } from './combobox'

/** The Mention Input's parts are the Combobox's, but for the root and the input. */
export const MentionInput = {
  Root: {
    kind: 'part',
    directive: MentionInputRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onQueryChange: ['queryChange', (event) => [event.query, event.details]],
      onItemInsert: ['itemInsert', (event) => [event.value, event.details]],
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onOpenChangeComplete: ['openChangeComplete', (open) => [open]],
      onItemHighlighted: ['itemHighlighted', (event) => [event.value, event.details]],
    },
    noElement: true,
  } satisfies PartDef,
  Input: {
    kind: 'part',
    directive: MentionInputInput,
    tag: 'textarea',
    outputs: {},
  } satisfies PartDef,
  Portal: Combobox.Portal,
  Positioner: Combobox.Positioner,
  Popup: Combobox.Popup,
  Arrow: Combobox.Arrow,
  List: Combobox.List,
  Item: Combobox.Item,
  Empty: Combobox.Empty,
  Group: Combobox.Group,
  GroupLabel: Combobox.GroupLabel,
  Collection: Combobox.Collection,
  Row: Combobox.Row,
  Separator: Combobox.Separator,
}

export * as MentionInputPositionerCssVariables from '../../../../../../tests/ui-upstream/react/src/combobox/positioner/ComboboxPositionerCssVars'
export * as MentionInputPositionerDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/positioner/ComboboxPositionerDataAttributes'
export * as MentionInputPopupDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/popup/ComboboxPopupDataAttributes'
export * as MentionInputArrowDataAttributes from '../../../../../../tests/ui-upstream/react/src/combobox/arrow/ComboboxArrowDataAttributes'
