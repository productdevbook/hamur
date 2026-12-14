import {
  ImageCompareAfter,
  ImageCompareBefore,
  ImageCompareDivider,
  ImageCompareHandle,
  ImageCompareRoot,
} from '../../../../src/image-compare'
import type { PartDef } from '../../renderer'

export const ImageCompare = {
  Root: {
    kind: 'part',
    directive: ImageCompareRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
      onValueCommitted: ['valueCommitted', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  Before: {
    kind: 'part',
    directive: ImageCompareBefore,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  After: { kind: 'part', directive: ImageCompareAfter, tag: 'div', outputs: {} } satisfies PartDef,
  Divider: {
    kind: 'part',
    directive: ImageCompareDivider,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Handle: {
    kind: 'part',
    directive: ImageCompareHandle,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
}
