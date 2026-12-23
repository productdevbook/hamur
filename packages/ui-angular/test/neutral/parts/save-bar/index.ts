import {
  SaveBarBar,
  SaveBarDiscard,
  SaveBarRoot,
  SaveBarSave,
  SaveBarStatus,
} from '../../../../src/save-bar'
import type { PartDef } from '../../renderer'

export const SaveBar = {
  Root: {
    kind: 'part',
    directive: SaveBarRoot,
    tag: 'ng-container',
    noElement: true,
    outputs: {
      onDiscard: ['discard', (details) => [details]],
      onDirtyChange: ['dirtyChange', (event) => [event.dirty, event.details]],
    },
  } satisfies PartDef,
  Bar: {
    kind: 'part',
    directive: SaveBarBar,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Status: {
    kind: 'part',
    directive: SaveBarStatus,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Save: {
    kind: 'part',
    directive: SaveBarSave,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Discard: {
    kind: 'part',
    directive: SaveBarDiscard,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
}
