import type { HTMLAnchorAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export interface SectionNavRootState {}

export interface SectionNavRootProps extends PartProps<SectionNavRootState> {
  /**
   * Whether Left, Right, Home and End move focus between the Links, and to the first focusable
   * element of an entry of the List without one. Every Link stays in the tab order.
   * @default true
   */
  navigationKeys?: boolean | undefined
  /**
   * Whether a List that scrolls sideways keeps the active Link in view: on mount, when another Link
   * becomes active, and on a resize unless focus is on another Link. It never scrolls the page.
   * @default true
   */
  scrollActiveIntoView?: boolean | undefined
}

export interface SectionNavListState {
  /**
   * Whether the List scrolls and links are out of view on the start side.
   */
  overflowXStart: boolean
  /**
   * Whether the List scrolls and links are out of view on the end side.
   */
  overflowXEnd: boolean
}

export interface SectionNavListProps extends PartProps<SectionNavListState> {}

export interface SectionNavItemState {
  /**
   * Whether the item's Link is the current section.
   */
  active: boolean
}

export interface SectionNavItemProps extends PartProps<SectionNavItemState> {}

export type SectionNavLinkState = SectionNavItemState

export interface SectionNavLinkProps
  extends PartProps<SectionNavLinkState>, Omit<HTMLAnchorAttributes, keyof PartProps> {
  /**
   * Whether the link is the current section: it gets `aria-current="page"`, the link and its Item get
   * `data-active`, and the Indicator moves to it. An `aria-current` given to the link wins: `location`
   * or `true` for a page below the section.
   * @default false
   */
  active?: boolean | undefined
  [attribute: string]: unknown
}

export interface SectionNavIndicatorState {
  /**
   * Whether a resize, not another active Link, is moving the Indicator.
   */
  resizing: boolean
}

export interface SectionNavIndicatorProps extends PartProps<SectionNavIndicatorState> {
  /**
   * Whether to place the Indicator, and scroll the List to the active Link, from the server HTML
   * before the page hydrates.
   * @default false
   */
  renderBeforeHydration?: boolean | undefined
}
