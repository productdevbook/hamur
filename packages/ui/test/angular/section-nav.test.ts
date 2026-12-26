import { afterEach, describe } from 'vitest'
import {
  SectionNav,
  SectionNavList,
  SectionNavItem,
  SectionNavIndicator,
} from '../../angular/section-nav/section-nav.ts'
import {
  sectionNavClassName,
  sectionNavListClassName,
  sectionNavItemClassName,
  sectionNavIndicatorClassName,
} from '../../styles/section-nav.ts'
import { itRendersParts } from './parts.ts'
import { unmountAll } from './render.ts'

afterEach(unmountAll)

describe('SectionNav', () => {
  itRendersParts([
    {
      name: 'SectionNav',
      imports: [SectionNav],
      template: `<nav uiSectionNav class="mt-7"></nav>`,
      slot: 'section-nav',
      tag: 'nav',
      className: sectionNavClassName,
    },
    {
      name: 'SectionNavList',
      imports: [SectionNav, SectionNavList],
      template: `<nav uiSectionNav><ul uiSectionNavList class="mt-7"></ul></nav>`,
      slot: 'section-nav-list',
      tag: 'ul',
      className: sectionNavListClassName,
    },
    {
      name: 'SectionNavItem',
      imports: [SectionNav, SectionNavItem],
      template: `<nav uiSectionNav><li uiSectionNavItem class="mt-7"></li></nav>`,
      slot: 'section-nav-item',
      tag: 'li',
      className: sectionNavItemClassName,
    },
    {
      name: 'SectionNavIndicator',
      imports: [SectionNav, SectionNavIndicator],
      template: `<nav uiSectionNav><li uiSectionNavIndicator class="mt-7"></li></nav>`,
      slot: 'section-nav-indicator',
      tag: 'li',
      className: sectionNavIndicatorClassName,
    },
  ])
})
