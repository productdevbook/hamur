import {
  GridListEmpty,
  GridListGroup,
  GridListGroupLabel,
  GridListItem,
  GridListItemContent,
  GridListItemDescription,
  GridListItemHandle,
  GridListItemIndicator,
  GridListItemText,
  GridListRoot,
} from '../../../../src/grid-list'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const GridList = {
  Root: part(GridListRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onHighlightChange: ['highlightChange', (value) => [value]],
    onItemHighlighted: ['itemHighlighted', (event) => [event.value, event.details]],
    onItemMove: ['itemMove', (event) => [event.move, event.details]],
  }),
  Item: part(GridListItem, 'div'),
  ItemContent: part(GridListItemContent, 'div'),
  ItemText: part(GridListItemText, 'span'),
  ItemDescription: part(GridListItemDescription, 'span'),
  ItemIndicator: part(GridListItemIndicator, 'span'),
  ItemHandle: part(GridListItemHandle, 'span'),
  Group: part(GridListGroup, 'div'),
  GroupLabel: part(GridListGroupLabel, 'div'),
  Empty: part(GridListEmpty, 'div'),
}
