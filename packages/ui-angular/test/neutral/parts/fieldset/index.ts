import { FieldsetLegend, FieldsetRoot } from '../../../../src/fieldset'
import type { PartDef } from '../../renderer'

export const Fieldset = {
  Root: { kind: 'part', directive: FieldsetRoot, tag: 'fieldset', outputs: {} } satisfies PartDef,
  Legend: { kind: 'part', directive: FieldsetLegend, tag: 'div', outputs: {} } satisfies PartDef,
}
