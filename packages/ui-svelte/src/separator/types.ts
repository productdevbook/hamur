import type { SeparatorOrientation, SeparatorState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { SeparatorState }

export interface SeparatorProps extends PartProps<SeparatorState> {
  /**
   * The orientation of the separator.
   * @default 'horizontal'
   */
  orientation?: SeparatorOrientation | undefined
}

export type SeparatorRootProps = SeparatorProps
