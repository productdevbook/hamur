import {
  ReasoningDisclosureRoot,
  ReasoningDisclosureTrigger,
  ReasoningDisclosureTime,
  ReasoningDisclosurePanel,
  ReasoningDisclosureViewport,
  ReasoningDisclosureStatus,
} from '../../../../src/reasoning-disclosure'
import type { PartDef } from '../../renderer'

export const ReasoningDisclosure = {
  Root: {
    kind: 'part',
    directive: ReasoningDisclosureRoot,
    tag: 'div',
    outputs: {
      onOpenChange: ['openChange', (event) => [event.open, event.details]],
      onDurationChange: ['durationChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: ReasoningDisclosureTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Time: {
    kind: 'part',
    directive: ReasoningDisclosureTime,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  Panel: {
    kind: 'part',
    directive: ReasoningDisclosurePanel,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: ReasoningDisclosureViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Status: {
    kind: 'part',
    directive: ReasoningDisclosureStatus,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
