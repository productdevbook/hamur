'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { linkCardParts } from '../root/LinkCardRoot'

/**
 * The link of the card, one for each Root. Its text is the card's name for assistive
 * technology. Use `render` for a router's link.
 * Renders an `<a>` element.
 */
export const LinkCardLink = linkCardParts.Link as unknown as React.ForwardRefExoticComponent<
  Omit<LinkCardLink.Props, 'ref'> & React.RefAttributes<HTMLAnchorElement>
>

export interface LinkCardLinkState {}

export interface LinkCardLinkProps extends BaseUIComponentProps<'a', LinkCardLinkState> {}

export namespace LinkCardLink {
  export type State = LinkCardLinkState
  export type Props = LinkCardLinkProps
}
