import { afterEach, describe } from 'vitest'
import {
  SectionNav,
  SectionNavList,
  SectionNavItem,
  SectionNavIndicator,
} from '../../svelte/section-nav'
import {
  sectionNavClassName,
  sectionNavListClassName,
  sectionNavItemClassName,
  sectionNavIndicatorClassName,
} from '../../styles/section-nav.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './mount.ts'

afterEach(unmountAll)

describe('SectionNav', () => {
  itRendersParts([
    {
      name: 'SectionNav',
      Component: SectionNav,
      slot: 'section-nav',
      tag: 'nav',
      className: sectionNavClassName,
    },
    {
      name: 'SectionNavList',
      Component: SectionNavList,
      wrap: { Component: SectionNav },
      slot: 'section-nav-list',
      tag: 'ul',
      className: sectionNavListClassName,
    },
    {
      name: 'SectionNavItem',
      Component: SectionNavItem,
      wrap: { Component: SectionNav },
      slot: 'section-nav-item',
      tag: 'li',
      className: sectionNavItemClassName,
    },
    {
      name: 'SectionNavIndicator',
      Component: SectionNavIndicator,
      wrap: { Component: SectionNav },
      slot: 'section-nav-indicator',
      tag: 'li',
      className: sectionNavIndicatorClassName,
    },
  ])
})
