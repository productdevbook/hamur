import {
  DrillDownMenuRoot,
  DrillDownMenuViewport,
  DrillDownMenuLevel,
  DrillDownMenuBack,
  DrillDownMenuTitle,
  DrillDownMenuList,
  DrillDownMenuItem,
  DrillDownMenuLink,
  DrillDownMenuTrigger,
} from '../../../../src/drill-down-menu'
import type { PartDef } from '../../renderer'

export const DrillDownMenu = {
  Root: {
    kind: 'part',
    directive: DrillDownMenuRoot,
    tag: 'nav',
    outputs: {
      onPathChange: ['pathChange', (event) => [event.path, event.details]],
      onPathChangeComplete: ['pathChangeComplete', (path) => [path]],
    },
  } satisfies PartDef,
  Viewport: {
    kind: 'part',
    directive: DrillDownMenuViewport,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Level: {
    kind: 'part',
    directive: DrillDownMenuLevel,
    tag: 'div',
    outputs: {},
  } satisfies PartDef,
  Back: {
    kind: 'part',
    directive: DrillDownMenuBack,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
  Title: {
    kind: 'part',
    directive: DrillDownMenuTitle,
    tag: 'h2',
    outputs: {},
  } satisfies PartDef,
  List: {
    kind: 'part',
    directive: DrillDownMenuList,
    tag: 'ul',
    outputs: {},
  } satisfies PartDef,
  Item: {
    kind: 'part',
    directive: DrillDownMenuItem,
    tag: 'li',
    outputs: {},
  } satisfies PartDef,
  Link: {
    kind: 'part',
    directive: DrillDownMenuLink,
    tag: 'a',
    outputs: {},
  } satisfies PartDef,
  Trigger: {
    kind: 'part',
    directive: DrillDownMenuTrigger,
    tag: 'button',
    outputs: {},
  } satisfies PartDef,
}
