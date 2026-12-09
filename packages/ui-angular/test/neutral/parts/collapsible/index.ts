import { CollapsiblePanel, CollapsibleRoot, CollapsibleTrigger } from '../../../../src/collapsible'
import type { PartDef } from '../../renderer'

export const Collapsible = {
  Root: {
    kind: 'part',
    directive: CollapsibleRoot,
    tag: 'div',
    outputs: {
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
    },
  } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: CollapsibleTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Panel: { kind: 'part', directive: CollapsiblePanel, tag: 'div', outputs: {} } satisfies PartDef,
}
