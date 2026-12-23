import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { sectionNavItemPrimitive, sectionNavItemTags } from '@hamur/ui-dom/section-nav'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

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
export function SectionNavItem(props: SectionNavItemProps): JSX.Element {
  return createComponent(sectionNavItemParts.Root, props as never)
}

export interface SectionNavItemProps
  extends
    PartProps<SectionNavItemState>,
    Omit<JSX.LiHTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SectionNavItem {
  export type State = SectionNavItemState
  export type Props = SectionNavItemProps
}

/**
 * The link to the section, named by its content, a counter included. Use `render` for a router's
 * link.
 * Renders an `<a>` element.
 */
export function SectionNavLink(props: SectionNavLinkProps): JSX.Element {
  return createComponent(sectionNavItemParts.Link, props as never)
}

export type SectionNavLinkState = SectionNavItemState

export interface SectionNavLinkProps
  extends
    PartProps<SectionNavLinkState>,
    Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, 'class' | 'style' | 'ref' | 'children'> {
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
