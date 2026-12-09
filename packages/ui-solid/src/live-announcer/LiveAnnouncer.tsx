import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { LiveAnnouncerState as CoreLiveAnnouncerState } from '@hamur/ui-core'
import { liveAnnouncerPrimitive, liveAnnouncerTags } from '@hamur/ui-dom/live-announcer'
import type { PartProps } from '../internals/Element'
import { createParts } from '../internals/primitive'

const parts = createParts(liveAnnouncerPrimitive, liveAnnouncerTags)

/**
 * A visually hidden element holding a polite and an assertive live region, which `announce()`
 * writes its messages into.
 * Renders a `<div>` element.
 */
export function LiveAnnouncer(props: LiveAnnouncerProps): JSX.Element {
  return createComponent(
    parts.Root,
    merge(props, {
      get children() {
        return [createComponent(parts.Polite, {}), createComponent(parts.Assertive, {})]
      },
    }) as never,
  )
}

export interface LiveAnnouncerState extends CoreLiveAnnouncerState {}

export interface LiveAnnouncerProps
  extends
    PartProps<LiveAnnouncerState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace LiveAnnouncer {
  export type Props = LiveAnnouncerProps
  export type State = LiveAnnouncerState
}
