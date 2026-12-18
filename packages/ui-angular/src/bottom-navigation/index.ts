import {
  BottomNavigationBadge,
  BottomNavigationIcon,
  BottomNavigationItem,
  BottomNavigationLabel,
  BottomNavigationLink,
} from './item'
import { BottomNavigationList, BottomNavigationRoot } from './parts'

export {
  BottomNavigationBadge,
  BottomNavigationIcon,
  BottomNavigationItem,
  BottomNavigationLabel,
  BottomNavigationLink,
  BottomNavigationList,
  BottomNavigationRoot,
}
export type { BottomNavigationListState, BottomNavigationRootState } from './parts'
export type {
  BottomNavigationBadgeState,
  BottomNavigationIconState,
  BottomNavigationItemState,
  BottomNavigationLabelState,
  BottomNavigationLinkState,
} from './item'

/** Every part of the bottom navigation, for `imports: [BottomNavigation]`. */
export const BottomNavigation = [
  BottomNavigationRoot,
  BottomNavigationList,
  BottomNavigationItem,
  BottomNavigationLink,
  BottomNavigationIcon,
  BottomNavigationLabel,
  BottomNavigationBadge,
] as const
