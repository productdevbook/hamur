'use client'
import type * as React from 'react'
import { sectionNavItemPrimitive, sectionNavItemTags } from '@hamur/ui-dom/section-nav'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const sectionNavItemParts = createParts(sectionNavItemPrimitive, sectionNavItemTags)

export interface SectionNavItemState {
  /**
   * Whether the item's Link is the current section.
   */
  active: boolean
}

/**
 * One section, around its Link.
 * Renders an `<li>` element.
 */
export const SectionNavItem =
  sectionNavItemParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<SectionNavItem.Props, 'ref'> & React.RefAttributes<HTMLLIElement>
  >

export interface SectionNavItemProps extends BaseUIComponentProps<'li', SectionNavItemState> {}

export namespace SectionNavItem {
  export type State = SectionNavItemState
  export type Props = SectionNavItemProps
}

/**
 * The link to the section, named by its content, a counter included. Use `render` for a router's
 * link.
 * Renders an `<a>` element.
 */
export const SectionNavLink =
  sectionNavItemParts.Link as unknown as React.ForwardRefExoticComponent<
    Omit<SectionNavLink.Props, 'ref'> & React.RefAttributes<HTMLAnchorElement>
  >

export type SectionNavLinkState = SectionNavItemState

export interface SectionNavLinkProps extends BaseUIComponentProps<'a', SectionNavLinkState> {
  /**
   * Whether the link is the current section: it gets `aria-current="page"`, the link and its Item get
   * `data-active`, and the Indicator moves to it. An `aria-current` given to the link wins: `location`
   * or `true` for a page below the section.
   * @default false
   */
  active?: boolean | undefined
}

export namespace SectionNavLink {
  export type State = SectionNavLinkState
  export type Props = SectionNavLinkProps
}
