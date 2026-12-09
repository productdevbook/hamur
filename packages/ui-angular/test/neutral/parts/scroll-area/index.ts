import {
  ScrollAreaContent,
  ScrollAreaCorner,
  ScrollAreaRoot,
  ScrollAreaScrollbar,
  ScrollAreaThumb,
  ScrollAreaViewport,
} from '../../../../src/scroll-area'
import type { PartDef } from '../../renderer'

export const ScrollArea = {
  Root: { kind: 'part', directive: ScrollAreaRoot, tag: 'div', outputs: {} } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: ScrollAreaViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Content: {
    kind: 'part',
    directive: ScrollAreaContent,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Scrollbar: {
    kind: 'part',
    directive: ScrollAreaScrollbar,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Thumb: { kind: 'part', directive: ScrollAreaThumb, tag: 'div', outputs: {} } satisfies PartDef,
  Corner: { kind: 'part', directive: ScrollAreaCorner, tag: 'div', outputs: {} } satisfies PartDef,
}
