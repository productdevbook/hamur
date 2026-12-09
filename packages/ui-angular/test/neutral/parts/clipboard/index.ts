import {
  ClipboardIndicator,
  ClipboardInput,
  ClipboardLabel,
  ClipboardRoot,
  ClipboardTrigger,
  ClipboardValue,
} from '../../../../src/clipboard'
import type { PartDef } from '../../renderer'

export const Clipboard = {
  Root: {
    kind: 'part',
    directive: ClipboardRoot,
    tag: 'div',
    outputs: {
      onStatusChange: ['statusChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Label: { kind: 'part', directive: ClipboardLabel, tag: 'label', outputs: {} } satisfies PartDef,
  Input: { kind: 'part', directive: ClipboardInput, tag: 'input', outputs: {} } satisfies PartDef,
  Value: { kind: 'part', directive: ClipboardValue, tag: 'span', outputs: {} } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: ClipboardTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: ClipboardIndicator,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
}
