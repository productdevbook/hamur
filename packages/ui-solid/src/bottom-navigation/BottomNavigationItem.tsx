import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import {
  bottomNavigationItemPrimitive,
  bottomNavigationItemTags,
} from '@hamur/ui-dom/bottom-navigation'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const bottomNavigationItemParts = createParts(
  bottomNavigationItemPrimitive,
  bottomNavigationItemTags,
)

export interface BottomNavigationItemState {
  /**
   * Whether the item's Link is the current destination.
   */
  active: boolean
}

/**
 * One destination: its Link, or a trigger of a popup for the destinations past five.
 * Renders a `<li>` element.
 */
export function BottomNavigationItem(props: BottomNavigationItemProps): JSX.Element {
  return createComponent(bottomNavigationItemParts.Root, props as never)
}

export interface BottomNavigationItemProps
  extends
    PartProps<BottomNavigationItemState>,
    Omit<JSX.LiHTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace BottomNavigationItem {
  export type State = BottomNavigationItemState
  export type Props = BottomNavigationItemProps
}

/**
 * The link to the destination, named by its Label and described by its Badge;
 * `aria-current="page"` while `active`. Use `render` for a router's link.
 * Renders an `<a>` element.
 */
export function BottomNavigationLink(props: BottomNavigationLinkProps): JSX.Element {
  return createComponent(bottomNavigationItemParts.Link, props as never)
}

export type BottomNavigationLinkState = BottomNavigationItemState

export interface BottomNavigationLinkProps
  extends
    PartProps<BottomNavigationLinkState>,
    Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the link is the current destination: it gets `aria-current="page"`, and the link,
   * its Item, Icon, Label and Badge get `data-active`.
   * @default false
   */
  active?: boolean | undefined
}

export namespace BottomNavigationLink {
  export type State = BottomNavigationLinkState
  export type Props = BottomNavigationLinkProps
}

/**
 * The destination's icon, hidden from assistive technology.
 * Renders a `<span>` element.
 */
export function BottomNavigationIcon(props: BottomNavigationIconProps): JSX.Element {
  return createComponent(bottomNavigationItemParts.Icon, props as never)
}

export type BottomNavigationIconState = BottomNavigationItemState

export interface BottomNavigationIconProps
  extends
    PartProps<BottomNavigationIconState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace BottomNavigationIcon {
  export type State = BottomNavigationIconState
  export type Props = BottomNavigationIconProps
}

/**
 * The destination's name. It names the Link however the CSS hides it.
 * Renders a `<span>` element.
 */
export function BottomNavigationLabel(props: BottomNavigationLabelProps): JSX.Element {
  return createComponent(bottomNavigationItemParts.Label, props as never)
}

export type BottomNavigationLabelState = BottomNavigationItemState

export interface BottomNavigationLabelProps
  extends
    PartProps<BottomNavigationLabelState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace BottomNavigationLabel {
  export type State = BottomNavigationLabelState
  export type Props = BottomNavigationLabelProps
}

/**
 * A count or status of the destination. It describes the Link; a change is not announced.
 * Renders a `<span>` element.
 */
export function BottomNavigationBadge(props: BottomNavigationBadgeProps): JSX.Element {
  return createComponent(bottomNavigationItemParts.Badge, props as never)
}

export type BottomNavigationBadgeState = BottomNavigationItemState

export interface BottomNavigationBadgeProps
  extends
    PartProps<BottomNavigationBadgeState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace BottomNavigationBadge {
  export type State = BottomNavigationBadgeState
  export type Props = BottomNavigationBadgeProps
}
