import type { HTMLAnchorAttributes } from 'svelte/elements'
import type { BottomNavigationScrollContainer } from '@hamur/ui-dom/bottom-navigation'
import type { PartProps } from '../internals/primitive.svelte'

export interface BottomNavigationRootState {
  /** Whether the bar is collapsed by scrolling. */
  collapsed: boolean
  /** Whether an on-screen keyboard is open. */
  keyboardOpen: boolean
}

export interface BottomNavigationRootProps extends PartProps<BottomNavigationRootState> {
  /**
   * Whether the bar collapses (`data-collapsed`) when the content scrolls down, or up for content
   * aligned to the bottom such as a chat. It expands again on a scroll back, at either end, when
   * focus enters it, on a press inside it and when the active Link changes.
   * @default 'never'
   */
  collapseOnScroll?: 'never' | 'down' | 'up' | undefined
  /**
   * The element whose scroll `collapseOnScroll` follows, or a function returning it. The
   * document's scrolling element by default.
   */
  scrollContainer?: BottomNavigationScrollContainer | undefined
  /**
   * Whether Left, Right, Home and End move focus between the Items: to the Link, or to the first
   * focusable element of an Item without one.
   * @default true
   */
  navigationKeys?: boolean | undefined
}

export type BottomNavigationListState = BottomNavigationRootState

export interface BottomNavigationListProps extends PartProps<BottomNavigationListState> {}

export interface BottomNavigationItemState {
  /** Whether the item's Link is the current destination. */
  active: boolean
}

export interface BottomNavigationItemProps extends PartProps<BottomNavigationItemState> {}

export type BottomNavigationLinkState = BottomNavigationItemState

export interface BottomNavigationLinkProps
  extends PartProps<BottomNavigationLinkState>, Omit<HTMLAnchorAttributes, keyof PartProps> {
  /**
   * Whether the link is the current destination: it gets `aria-current="page"`, and the link,
   * its Item, Icon, Label and Badge get `data-active`.
   * @default false
   */
  active?: boolean | undefined
  [attribute: string]: unknown
}

export type BottomNavigationIconState = BottomNavigationItemState

export interface BottomNavigationIconProps extends PartProps<BottomNavigationIconState> {}

export type BottomNavigationLabelState = BottomNavigationItemState

export interface BottomNavigationLabelProps extends PartProps<BottomNavigationLabelState> {}

export type BottomNavigationBadgeState = BottomNavigationItemState

export interface BottomNavigationBadgeProps extends PartProps<BottomNavigationBadgeState> {}
