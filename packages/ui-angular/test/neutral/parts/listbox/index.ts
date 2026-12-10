import {
  ListboxEmpty,
  ListboxGroup,
  ListboxGroupLabel,
  ListboxItem,
  ListboxItemIndicator,
  ListboxItemText,
  ListboxRoot,
  ListboxSeparator,
} from '../../../../src/listbox'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const Listbox = {
  Root: part(ListboxRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onHighlightChange: ['highlightChange', (value) => [value]],
    onItemHighlighted: ['itemHighlighted', (event) => [event.value, event.details]],
  }),
  Item: part(ListboxItem, 'div'),
  ItemIndicator: part(ListboxItemIndicator, 'span'),
  ItemText: part(ListboxItemText, 'div'),
  Group: part(ListboxGroup, 'div'),
  GroupLabel: part(ListboxGroupLabel, 'div'),
  Separator: part(ListboxSeparator, 'div'),
  Empty: part(ListboxEmpty, 'div'),
}
