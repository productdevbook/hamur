import {
  TimerLabel,
  TimerRoot,
  TimerSegment,
  TimerSegmentLabel,
  TimerSeparator,
  TimerTrigger,
  TimerValue,
} from '../../../../src/timer'
import type { PartDef } from '../../renderer'

export const Timer = {
  Root: {
    kind: 'part',
    directive: TimerRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onTick: ['tick', (time) => [time]],
      onComplete: ['complete', (details) => [details]],
    },
  } satisfies PartDef,
  Label: { kind: 'part', directive: TimerLabel, tag: 'span', outputs: {} } satisfies PartDef,
  Value: { kind: 'part', directive: TimerValue, tag: 'time', outputs: {} } satisfies PartDef,
  Segment: { kind: 'part', directive: TimerSegment, tag: 'span', outputs: {} } satisfies PartDef,
  SegmentLabel: {
    kind: 'part',
    directive: TimerSegmentLabel,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  Separator: {
    kind: 'part',
    directive: TimerSeparator,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  Trigger: { kind: 'part', directive: TimerTrigger, tag: 'button', outputs: {} } satisfies PartDef,
}
