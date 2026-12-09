import {
  SearchFieldClear,
  SearchFieldIcon,
  SearchFieldInput,
  SearchFieldRoot,
} from '../../../../src/search-field'
import type { PartDef } from '../../renderer'

export const SearchField = {
  Root: {
    kind: 'part',
    directive: SearchFieldRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Input: {
    kind: 'part',
    directive: SearchFieldInput,
    tag: 'input',
    outputs: {},
  } satisfies PartDef,
  Clear: {
    kind: 'part',
    directive: SearchFieldClear,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Icon: {
    kind: 'part',
    directive: SearchFieldIcon,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
