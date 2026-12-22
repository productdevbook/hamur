import type { HTMLAnchorAttributes } from 'svelte/elements'
import type { PartProps } from '../internals/primitive.svelte'

export interface LinkCardRootState {
  /** Whether a Link with an `href` is bound. */
  linked: boolean
}

export interface LinkCardRootProps extends PartProps<LinkCardRootState> {}

export interface LinkCardLinkState {}

export interface LinkCardLinkProps
  extends PartProps<LinkCardLinkState>, Omit<HTMLAnchorAttributes, keyof PartProps> {
  [attribute: string]: unknown
}
