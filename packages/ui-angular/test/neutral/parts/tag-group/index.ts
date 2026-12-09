import {
  TagGroupEmpty,
  TagGroupRoot,
  TagGroupTag,
  TagGroupTagContent,
  TagGroupTagRemove,
  TagGroupTagText,
} from '../../../../src/tag-group'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const TagGroup = {
  Root: part(TagGroupRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onItemMove: ['itemMove', (event) => [event.move, event.details]],
  }),
  Tag: part(TagGroupTag, 'div'),
  TagContent: part(TagGroupTagContent, 'div'),
  TagText: part(TagGroupTagText, 'span'),
  TagRemove: part(TagGroupTagRemove, 'button'),
  Empty: part(TagGroupEmpty, 'div'),
}
