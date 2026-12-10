import type { PresenceState, PresenceTransitionStatus } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { PresenceState, PresenceTransitionStatus }

export interface PresenceProps extends PartProps<PresenceState> {
  /** Whether the element is shown. When it turns false, the element exits, then leaves. */
  present: boolean
  /**
   * Whether the element stays in the document, hidden, while not present.
   * @default false
   */
  keepMounted?: boolean | undefined
  /** Called once the enter or exit animation of a change of `present` has finished. */
  onPresentChangeComplete?: ((present: boolean) => void) | undefined
}

export type PresenceRootProps = PresenceProps
