import {
  bottomNavigationItemPrimitive,
  bottomNavigationItemTags,
  bottomNavigationPrimitive,
  bottomNavigationTags,
} from '@hamur/ui-dom/bottom-navigation'
import { createParts } from '../primitive'

export interface BottomNavigationRootState {
  /** Whether the bar is collapsed by scrolling. */
  collapsed: boolean
  /** Whether an on-screen keyboard is open. */
  keyboardOpen: boolean
}
export type BottomNavigationListState = BottomNavigationRootState

export interface BottomNavigationItemState {
  /** Whether the item's Link is the current destination. */
  active: boolean
}
export type BottomNavigationLinkState = BottomNavigationItemState
export type BottomNavigationIconState = BottomNavigationItemState
export type BottomNavigationLabelState = BottomNavigationItemState
export type BottomNavigationBadgeState = BottomNavigationItemState

const rootParts = createParts(bottomNavigationPrimitive, bottomNavigationTags)
const itemParts = createParts(bottomNavigationItemPrimitive, bottomNavigationItemTags)

/**
 * The navigation landmark at the bottom of the screen. Name it with `aria-label` or
 * `aria-labelledby` when the page has another navigation landmark. While mounted it writes its
 * height to `--bottom-navigation-height` on the document element.
 * Renders a `<nav>` element.
 */
export const BottomNavigationRoot = rootParts.Root

/**
 * The list of the Items.
 * Renders a `<ul>` element.
 */
export const BottomNavigationList = rootParts.List

/**
 * One destination: its Link, or a trigger of a popup for the destinations past five.
 * Renders an `<li>` element.
 */
export const BottomNavigationItem = itemParts.Root

/**
 * The link to the destination, named by its Label and described by its Badge;
 * `aria-current="page"` while `active`. Use `render` for a router's link.
 * Renders an `<a>` element.
 */
export const BottomNavigationLink = itemParts.Link

/**
 * The destination's icon, hidden from assistive technology.
 * Renders a `<span>` element.
 */
export const BottomNavigationIcon = itemParts.Icon

/**
 * The destination's name. It names the Link however the CSS hides it.
 * Renders a `<span>` element.
 */
export const BottomNavigationLabel = itemParts.Label

/**
 * A count or status of the destination. It describes the Link; a change is not announced.
 * Renders a `<span>` element.
 */
export const BottomNavigationBadge = itemParts.Badge

export const BottomNavigation = {
  Root: BottomNavigationRoot,
  List: BottomNavigationList,
  Item: BottomNavigationItem,
  Link: BottomNavigationLink,
  Icon: BottomNavigationIcon,
  Label: BottomNavigationLabel,
  Badge: BottomNavigationBadge,
}
