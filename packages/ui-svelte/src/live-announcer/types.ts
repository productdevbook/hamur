import type { LiveAnnouncerState } from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { LiveAnnouncerState }

export interface LiveAnnouncerProps extends PartProps<LiveAnnouncerState> {}

export type LiveAnnouncerRootProps = LiveAnnouncerProps
