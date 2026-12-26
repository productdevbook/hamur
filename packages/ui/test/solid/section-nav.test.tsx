import { afterEach, describe } from 'vitest'
import {
  SectionNav,
  SectionNavList,
  SectionNavItem,
  SectionNavIndicator,
} from '../../solid/section-nav.tsx'
import {
  sectionNavClassName,
  sectionNavListClassName,
  sectionNavItemClassName,
  sectionNavIndicatorClassName,
} from '../../styles/section-nav.ts'
import { itRendersParts } from './parts.tsx'
import { cleanup } from './render.tsx'

afterEach(cleanup)

describe('SectionNav', () => {
  itRendersParts([
    {
      name: 'SectionNav',
      Component: SectionNav,
      props: { 'aria-label': 'Guide' },
      slot: 'section-nav',
      tag: 'nav',
      className: sectionNavClassName,
    },
    {
      name: 'SectionNavList',
      Component: SectionNavList,
      wrap: (child) => <SectionNav aria-label="Guide">{child()}</SectionNav>,
      slot: 'section-nav-list',
      tag: 'ul',
      className: sectionNavListClassName,
    },
    {
      name: 'SectionNavItem',
      Component: SectionNavItem,
      wrap: (child) => <SectionNav aria-label="Guide">{child()}</SectionNav>,
      slot: 'section-nav-item',
      tag: 'li',
      className: sectionNavItemClassName,
    },
    {
      name: 'SectionNavIndicator',
      Component: SectionNavIndicator,
      wrap: (child) => <SectionNav aria-label="Guide">{child()}</SectionNav>,
      slot: 'section-nav-indicator',
      tag: 'li',
      className: sectionNavIndicatorClassName,
    },
  ])
})
