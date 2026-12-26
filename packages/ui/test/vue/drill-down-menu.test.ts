import { h } from 'vue'
import { afterEach, describe } from 'vitest'
import { DrillDownMenu, DrillDownMenuViewport, DrillDownMenuLevel } from '../../vue/drill-down-menu'
import {
  drillDownMenuClassName,
  drillDownMenuViewportClassName,
  drillDownMenuLevelClassName,
} from '../../styles/drill-down-menu.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './mount.ts'

afterEach(unmountAll)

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
      wrap: (child) => h(DrillDownMenu, null, () => child),
      slot: 'drill-down-menu-viewport',
      tag: 'div',
      className: drillDownMenuViewportClassName,
    },
    {
      name: 'DrillDownMenuLevel',
      Component: DrillDownMenuLevel,
      wrap: (child) => h(DrillDownMenu, null, () => child),
      slot: 'drill-down-menu-level',
      tag: 'div',
      className: drillDownMenuLevelClassName,
    },
  ])
})
