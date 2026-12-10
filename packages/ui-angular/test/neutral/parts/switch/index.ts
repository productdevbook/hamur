import { SwitchRoot, SwitchThumb } from '../../../../src/switch'
import type { PartDef } from '../../renderer'

const checkedChange: PartDef['outputs'] = {
  onCheckedChange: ['checkedChange', (event) => [event.checked, event.details]],
}

export const Switch = {
  Root: {
    kind: 'part',
    directive: SwitchRoot,
    tag: 'span',
    outputs: checkedChange,
  } satisfies PartDef,
  Thumb: { kind: 'part', directive: SwitchThumb, tag: 'span', outputs: {} } satisfies PartDef,
}
