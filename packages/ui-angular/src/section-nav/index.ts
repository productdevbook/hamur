import { SectionNavItem, SectionNavLink } from './item'
import { SectionNavIndicator, SectionNavList, SectionNavRoot } from './parts'

export { SectionNavIndicator, SectionNavItem, SectionNavLink, SectionNavList, SectionNavRoot }
export type { SectionNavIndicatorState, SectionNavListState, SectionNavRootState } from './parts'
export type { SectionNavItemState, SectionNavLinkState } from './item'

/** Every part of the section nav, for `imports: [SectionNav]`. */
export const SectionNav = [
  SectionNavRoot,
  SectionNavList,
  SectionNavItem,
  SectionNavLink,
  SectionNavIndicator,
] as const
