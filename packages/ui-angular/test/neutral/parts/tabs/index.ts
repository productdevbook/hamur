import { TabsIndicator, TabsList, TabsPanel, TabsRoot, TabsTab } from '../../../../src/tabs'
import type { PartDef } from '../../renderer'

export const Tabs = {
  Root: {
    kind: 'part',
    directive: TabsRoot,
    tag: 'div',
    outputs: {
      onValueChange: ['valueChange', (event) => [event.value, event.details]],
    },
  } satisfies PartDef,
  List: { kind: 'part', directive: TabsList, tag: 'div', outputs: {} } satisfies PartDef,
  Tab: { kind: 'part', directive: TabsTab, tag: 'button', outputs: {} } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: TabsIndicator,
    tag: 'span',
    outputs: {},
  } satisfies PartDef,
  Panel: { kind: 'part', directive: TabsPanel, tag: 'div', outputs: {} } satisfies PartDef,
}
