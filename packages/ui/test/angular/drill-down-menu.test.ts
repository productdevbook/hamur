import { afterEach, describe } from 'vitest'
import {
  DrillDownMenu,
  DrillDownMenuViewport,
  DrillDownMenuLevel,
} from '../../angular/drill-down-menu/drill-down-menu.ts'
import {
  drillDownMenuClassName,
  drillDownMenuViewportClassName,
  drillDownMenuLevelClassName,
} from '../../styles/drill-down-menu.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('DrillDownMenu', () => {
  itRendersParts([
    {
      name: 'DrillDownMenu',
      imports: [DrillDownMenu],
      template: `<nav uiDrillDownMenu class="mt-7"></nav>`,
      slot: 'drill-down-menu',
      tag: 'nav',
      className: drillDownMenuClassName,
    },
    {
      name: 'DrillDownMenuViewport',
      imports: [DrillDownMenu, DrillDownMenuViewport],
      template: `<nav uiDrillDownMenu><div uiDrillDownMenuViewport class="mt-7"></div></nav>`,
      slot: 'drill-down-menu-viewport',
      tag: 'div',
      className: drillDownMenuViewportClassName,
    },
    {
      name: 'DrillDownMenuLevel',
      imports: [DrillDownMenu, DrillDownMenuLevel],
      template: `<nav uiDrillDownMenu><div uiDrillDownMenuLevel class="mt-7"></div></nav>`,
      slot: 'drill-down-menu-level',
      tag: 'div',
      className: drillDownMenuLevelClassName,
    },
  ])
})
