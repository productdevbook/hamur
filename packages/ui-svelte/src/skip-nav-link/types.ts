import type { SkipNavLinkState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { SkipNavLinkState }

export interface SkipNavLinkProps extends Omit<PartProps<SkipNavLinkState>, 'ref'> {
  ref?: HTMLAnchorElement | null | undefined
  /**
   * The `id` of the element that receives focus when it is activated.
   * @default 'main-content'
   */
  targetId?: string | undefined
}

export type SkipNavLinkRootProps = SkipNavLinkProps
