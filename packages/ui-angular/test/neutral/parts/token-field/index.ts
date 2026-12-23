import { TokenFieldInput, TokenFieldPositioner, TokenFieldRoot } from '../../../../src/token-field'
import type { PartDef } from '../../renderer'
import { MentionInputCombobox as Combobox } from '../mention-input/combobox'

const part = (directive: PartDef['directive']) =>
  ({ kind: 'part', directive, tag: 'div', outputs: {} }) satisfies PartDef

/** The Token Field's parts are the Combobox's, but for the root, the input and the positioner. */
export const TokenField = {
  ...Combobox,
  Root: {
    kind: 'part',
    directive: TokenFieldRoot,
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
  Input: part(TokenFieldInput),
  Positioner: part(TokenFieldPositioner),
}
