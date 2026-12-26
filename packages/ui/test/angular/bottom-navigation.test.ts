import { afterEach, describe } from 'vitest'
import {
  BottomNavigation,
  BottomNavigationList,
  BottomNavigationItem,
} from '../../angular/bottom-navigation/bottom-navigation.ts'
import {
  bottomNavigationClassName,
  bottomNavigationListClassName,
  bottomNavigationItemClassName,
} from '../../styles/bottom-navigation.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('BottomNavigation', () => {
  itRendersParts([
    {
      name: 'BottomNavigation',
      imports: [BottomNavigation],
      template: `<nav uiBottomNavigation class="mt-7"></nav>`,
      slot: 'bottom-navigation',
      tag: 'nav',
      className: bottomNavigationClassName,
    },
    {
      name: 'BottomNavigationList',
      imports: [BottomNavigation, BottomNavigationList],
      template: `<nav uiBottomNavigation><ul uiBottomNavigationList class="mt-7"></ul></nav>`,
      slot: 'bottom-navigation-list',
      tag: 'ul',
      className: bottomNavigationListClassName,
    },
    {
      name: 'BottomNavigationItem',
      imports: [BottomNavigation, BottomNavigationItem],
      template: `<nav uiBottomNavigation><li uiBottomNavigationItem class="mt-7"></li></nav>`,
      slot: 'bottom-navigation-item',
      tag: 'li',
      className: bottomNavigationItemClassName,
    },
  ])
})
