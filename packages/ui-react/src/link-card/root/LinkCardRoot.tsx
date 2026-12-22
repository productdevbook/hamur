'use client'
import type * as React from 'react'
import { linkCardPrimitive, linkCardTags } from '@hamur/ui-dom/link-card'
import { createParts } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const linkCardParts = createParts(linkCardPrimitive, linkCardTags)

/**
 * The surface that follows its Link: a press outside its controls, with no text selected, acts
 * on the Link. Use `render` for a list item or a table row.
 * Renders a `<div>` element.
 */
export const LinkCardRoot = linkCardParts.Root as unknown as React.ForwardRefExoticComponent<
  Omit<LinkCardRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface LinkCardRootState {
  /**
   * Whether a Link with an `href` is bound.
   */
  linked: boolean
}

export interface LinkCardRootProps extends BaseUIComponentProps<'div', LinkCardRootState> {}

export namespace LinkCardRoot {
  export type State = LinkCardRootState
  export type Props = LinkCardRootProps
}
