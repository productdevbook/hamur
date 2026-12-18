'use client'
import type * as React from 'react'
import {
  bottomNavigationItemPrimitive,
  bottomNavigationItemTags,
} from '@hamur/ui-dom/bottom-navigation'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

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
 * Renders an `<li>` element.
 */
export const BottomNavigationItem =
  bottomNavigationItemParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<BottomNavigationItem.Props, 'ref'> & React.RefAttributes<HTMLLIElement>
  >

export interface BottomNavigationItemProps extends BaseUIComponentProps<
  'li',
  BottomNavigationItemState
> {}

export namespace BottomNavigationItem {
  export type State = BottomNavigationItemState
  export type Props = BottomNavigationItemProps
}

/**
 * The link to the destination, named by its Label and described by its Badge;
 * `aria-current="page"` while `active`. Use `render` for a router's link.
 * Renders an `<a>` element.
 */
export const BottomNavigationLink =
  bottomNavigationItemParts.Link as unknown as React.ForwardRefExoticComponent<
    Omit<BottomNavigationLink.Props, 'ref'> & React.RefAttributes<HTMLAnchorElement>
  >

export type BottomNavigationLinkState = BottomNavigationItemState

export interface BottomNavigationLinkProps extends BaseUIComponentProps<
  'a',
  BottomNavigationLinkState
> {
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
export const BottomNavigationIcon =
  bottomNavigationItemParts.Icon as unknown as React.ForwardRefExoticComponent<
    Omit<BottomNavigationIcon.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
  >

export type BottomNavigationIconState = BottomNavigationItemState

export interface BottomNavigationIconProps extends BaseUIComponentProps<
  'span',
  BottomNavigationIconState
> {}

export namespace BottomNavigationIcon {
  export type State = BottomNavigationIconState
  export type Props = BottomNavigationIconProps
}

/**
 * The destination's name. It names the Link however the CSS hides it.
 * Renders a `<span>` element.
 */
export const BottomNavigationLabel =
  bottomNavigationItemParts.Label as unknown as React.ForwardRefExoticComponent<
    Omit<BottomNavigationLabel.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
  >

export type BottomNavigationLabelState = BottomNavigationItemState

export interface BottomNavigationLabelProps extends BaseUIComponentProps<
  'span',
  BottomNavigationLabelState
> {}

export namespace BottomNavigationLabel {
  export type State = BottomNavigationLabelState
  export type Props = BottomNavigationLabelProps
}

/**
 * A count or status of the destination. It describes the Link; a change is not announced.
 * Renders a `<span>` element.
 */
export const BottomNavigationBadge =
  bottomNavigationItemParts.Badge as unknown as React.ForwardRefExoticComponent<
    Omit<BottomNavigationBadge.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
  >

export type BottomNavigationBadgeState = BottomNavigationItemState

export interface BottomNavigationBadgeProps extends BaseUIComponentProps<
  'span',
  BottomNavigationBadgeState
> {}

export namespace BottomNavigationBadge {
  export type State = BottomNavigationBadgeState
  export type Props = BottomNavigationBadgeProps
}
