import {
  ProgressIndicator,
  ProgressLabel,
  ProgressRoot,
  ProgressTrack,
  ProgressValue,
} from '../../../../src/progress'
import type { PartDef } from '../../renderer'

export const Progress = {
  Root: { kind: 'part', directive: ProgressRoot, tag: 'div', outputs: {} } satisfies PartDef,
  Track: { kind: 'part', directive: ProgressTrack, tag: 'div', outputs: {} } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: ProgressIndicator,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Value: { kind: 'part', directive: ProgressValue, tag: 'span', outputs: {} } satisfies PartDef,
  Label: { kind: 'part', directive: ProgressLabel, tag: 'span', outputs: {} } satisfies PartDef,
}
