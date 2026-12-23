import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { linkCardPrimitive, linkCardTags } from '@hamur/ui-dom/link-card'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

export const linkCardParts = createParts(linkCardPrimitive, linkCardTags)

export interface LinkCardRootState {
  /**
   * Whether a Link with an `href` is bound.
   */
  linked: boolean
}

/**
 * The surface that follows its Link: a press outside its controls, with no text selected, acts
 * on the Link. Use `render` for a list item or a table row.
 * Renders a `<div>` element.
 */
export function LinkCardRoot(props: LinkCardRootProps): JSX.Element {
  return createComponent(linkCardParts.Root, props as never)
}

export interface LinkCardRootProps
  extends
    PartProps<LinkCardRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace LinkCardRoot {
  export type State = LinkCardRootState
  export type Props = LinkCardRootProps
}

/**
 * The link of the card, one for each Root. Its text is the card's name for assistive
 * technology. Use `render` for a router's link.
 * Renders an `<a>` element.
 */
export function LinkCardLink(props: LinkCardLinkProps): JSX.Element {
  return createComponent(linkCardParts.Link, props as never)
}

export interface LinkCardLinkState {}

export interface LinkCardLinkProps
  extends
    PartProps<LinkCardLinkState>,
    Omit<JSX.AnchorHTMLAttributes<HTMLAnchorElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace LinkCardLink {
  export type State = LinkCardLinkState
  export type Props = LinkCardLinkProps
}
