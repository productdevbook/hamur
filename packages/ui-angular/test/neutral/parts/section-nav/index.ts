import {
  SectionNavIndicator,
  SectionNavItem,
  SectionNavLink,
  SectionNavList,
  SectionNavRoot,
} from '../../../../src/section-nav'
import type { PartDef } from '../../renderer'

export const SectionNav = {
  Root: {
    kind: 'part',
    directive: SectionNavRoot,
    tag: 'nav',
    outputs: {},
  } satisfies PartDef,
  List: {
    kind: 'part',
    directive: SectionNavList,
    tag: 'ul',
    outputs: {},
  } satisfies PartDef,
  Item: {
    kind: 'part',
    directive: SectionNavItem,
    tag: 'li',
    outputs: {},
  } satisfies PartDef,
  Link: {
    kind: 'part',
    directive: SectionNavLink,
    tag: 'a',
    outputs: {},
  } satisfies PartDef,
  Indicator: {
    kind: 'part',
    directive: SectionNavIndicator,
    tag: 'li',
    outputs: {},
  } satisfies PartDef,
}
