import { linkCardPrimitive, linkCardTags } from '@hamur/ui-dom/link-card'
import { createParts } from '../primitive'

export interface LinkCardRootState {
  /** Whether a Link with an `href` is bound. */
  linked: boolean
}
export interface LinkCardLinkState {}

const parts = createParts(linkCardPrimitive, linkCardTags)

/**
 * The surface that follows its Link: a press outside its controls, with no text selected, acts
 * on the Link. Use `render` for a list item or a table row.
 * Renders a `<div>` element.
 */
export const LinkCardRoot = parts.Root

/**
 * The link of the card, one for each Root. Its text is the card's name for assistive
 * technology. Use `render` for a router's link.
 * Renders an `<a>` element.
 */
export const LinkCardLink = parts.Link

export const LinkCard = {
  Root: LinkCardRoot,
  Link: LinkCardLink,
}
