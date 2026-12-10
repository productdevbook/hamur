import { SplitterPanel, SplitterRoot, SplitterSeparator } from '../../../../src/splitter'
import type { PartDef } from '../../renderer'

const part = (directive: PartDef['directive'], tag: string, outputs: PartDef['outputs'] = {}) =>
  ({ kind: 'part', directive, tag, outputs }) satisfies PartDef

export const Splitter = {
  Root: part(SplitterRoot, 'div', {
    onValueChange: ['valueChange', (event) => [event.value, event.details]],
    onValueCommitted: ['valueCommitted', (event) => [event.value, event.details]],
  }),
  Panel: part(SplitterPanel, 'div'),
  Separator: part(SplitterSeparator, 'div'),
}
