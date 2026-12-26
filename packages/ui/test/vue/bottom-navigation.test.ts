import { h } from 'vue'
import { afterEach, describe } from 'vitest'
import {
  BottomNavigation,
  BottomNavigationList,
  BottomNavigationItem,
} from '../../vue/bottom-navigation'
import {
  bottomNavigationClassName,
  bottomNavigationListClassName,
  bottomNavigationItemClassName,
} from '../../styles/bottom-navigation.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './mount.ts'

afterEach(unmountAll)

describe('BottomNavigation', () => {
  itRendersParts([
    {
      name: 'BottomNavigation',
      Component: BottomNavigation,
      slot: 'bottom-navigation',
      tag: 'nav',
      className: bottomNavigationClassName,
    },
    {
      name: 'BottomNavigationList',
      Component: BottomNavigationList,
      wrap: (child) => h(BottomNavigation, null, () => child),
      slot: 'bottom-navigation-list',
      tag: 'ul',
      className: bottomNavigationListClassName,
    },
    {
      name: 'BottomNavigationItem',
      Component: BottomNavigationItem,
      wrap: (child) => h(BottomNavigation, null, () => child),
      slot: 'bottom-navigation-item',
      tag: 'li',
      className: bottomNavigationItemClassName,
    },
  ])
})
