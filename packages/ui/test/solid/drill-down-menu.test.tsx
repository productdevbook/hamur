import { afterEach, describe } from 'vitest'
import {
  DrillDownMenu,
  DrillDownMenuViewport,
  DrillDownMenuLevel,
} from '../../solid/drill-down-menu.tsx'
import {
  drillDownMenuClassName,
  drillDownMenuViewportClassName,
  drillDownMenuLevelClassName,
} from '../../styles/drill-down-menu.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

describe('DrillDownMenu', () => {
  itRendersParts([
    {
      name: 'DrillDownMenu',
      Component: DrillDownMenu,
      slot: 'drill-down-menu',
      tag: 'nav',
      className: drillDownMenuClassName,
    },
    {
      name: 'DrillDownMenuViewport',
      Component: DrillDownMenuViewport,
      wrap: (child) => <DrillDownMenu>{child()}</DrillDownMenu>,
      slot: 'drill-down-menu-viewport',
      tag: 'div',
      className: drillDownMenuViewportClassName,
    },
    {
      name: 'DrillDownMenuLevel',
      Component: DrillDownMenuLevel,
      wrap: (child) => <DrillDownMenu>{child()}</DrillDownMenu>,
      slot: 'drill-down-menu-level',
      tag: 'div',
      className: drillDownMenuLevelClassName,
    },
  ])
})
