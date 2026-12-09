import {
  NumberFieldDecrement,
  NumberFieldGroup,
  NumberFieldIncrement,
  NumberFieldInput,
  NumberFieldRoot,
  NumberFieldScrubArea,
  NumberFieldScrubAreaCursor,
} from '../../../../src/number-field'
import type { PartDef } from '../../renderer'

export const NumberField = {
  Root: {
    kind: 'part',
    directive: NumberFieldRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueCommitted: ['valueCommitted', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Group: { kind: 'part', directive: NumberFieldGroup, tag: 'div', outputs: {} } satisfies PartDef,
  Increment: {
    kind: 'part',
    directive: NumberFieldIncrement,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Decrement: {
    kind: 'part',
    directive: NumberFieldDecrement,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Input: { kind: 'part', directive: NumberFieldInput, tag: 'input', outputs: {} } satisfies PartDef,
  ScrubArea: {
    kind: 'part',
    directive: NumberFieldScrubArea,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  ScrubAreaCursor: {
    kind: 'part',
    directive: NumberFieldScrubAreaCursor,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
