import { CheckboxIndicator, CheckboxRoot } from '../../../../src/checkbox'
import type { PartDef } from '../../renderer'

const checkedChange: PartDef['outputs'] = {
  onCheckedChange: ['checkedChange', (event) => [event.checked, event.details]],
}

export const Checkbox = {
  Root: {
    kind: 'part',
    directive: CheckboxRoot,
    tag: 'span',
    outputs: checkedChange,
  } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: CheckboxIndicator,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
