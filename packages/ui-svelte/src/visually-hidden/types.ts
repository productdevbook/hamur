import type { VisuallyHiddenState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { VisuallyHiddenState }

export interface VisuallyHiddenProps extends PartProps<VisuallyHiddenState> {}

export type VisuallyHiddenRootProps = VisuallyHiddenProps
