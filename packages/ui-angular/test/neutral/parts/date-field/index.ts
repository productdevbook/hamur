import {
  DateFieldClear,
  DateFieldInput,
  DateFieldRoot,
  DateFieldSegment,
} from '../../../../src/date-field'
import { converter } from '../../adapter'
import type { HostDef, PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const ROOT_OUTPUTS: PartDef['outputs'] = {
  onValueChange: ['valueChange', (event) => [event.value, event.details]],
  onIncompleteChange: ['incompleteChange', (event) => [event.value, event.details]],
}

const SEGMENT_INPUT = part(DateFieldSegment, 'input')
const SEGMENT_LITERAL = part(DateFieldSegment, 'span')

/**
 * `DateField.Segment`: upstream picks the element from the segment (an `input` for an editable
 * one, a `span` for a literal); in a template the consumer writes the element.
 */
function SegmentHost(props: Record<string, any>) {
  const { children, ...rest } = props
  const def = rest.segment?.editable === false ? SEGMENT_LITERAL : SEGMENT_INPUT
  return converter.build(def, rest, children === undefined ? [] : [children].flat(), null)
}

/** The parts the three fields share, after their Root. */
export const DATE_FIELD_PARTS = {
  Input: part(DateFieldInput, 'div'),
  Segment: { kind: 'host', fn: SegmentHost } satisfies HostDef,
  Clear: part(DateFieldClear, 'button'),
}

export const DateField = {
  Root: part(DateFieldRoot, 'div', ROOT_OUTPUTS),
  ...DATE_FIELD_PARTS,
}
