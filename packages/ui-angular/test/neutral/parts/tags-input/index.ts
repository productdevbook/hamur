import {
  TagsInputClear,
  TagsInputInput,
  TagsInputList,
  TagsInputRoot,
  TagsInputTag,
  TagsInputTagContent,
  TagsInputTagEditInput,
  TagsInputTagRemove,
  TagsInputTagText,
} from '../../../../src/tags-input'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const TagsInput = {
  Root: part(TagsInputRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onInputValueChange: ['inputValueChange', (event) => [event.value, event.details]],
    onTagReject: ['tagReject', (event) => [event.rejections, event.details]],
  }),
  List: part(TagsInputList, 'div'),
  Tag: part(TagsInputTag, 'div'),
  TagContent: part(TagsInputTagContent, 'div'),
  TagText: part(TagsInputTagText, 'span'),
  TagRemove: part(TagsInputTagRemove, 'button'),
  TagEditInput: part(TagsInputTagEditInput, 'input'),
  Input: part(TagsInputInput, 'input'),
  Clear: part(TagsInputClear, 'button'),
}
