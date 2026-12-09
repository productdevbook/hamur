'use client'
import type * as React from 'react'
import { liveAnnouncerPrimitive, liveAnnouncerTags } from '@hamur/ui-dom/live-announcer'
import { createParts } from '../internals/primitive'
import type { BaseUIComponentProps } from '../internals/types'

const parts = createParts(liveAnnouncerPrimitive, liveAnnouncerTags)
const Root = parts.Root as React.FC<LiveAnnouncer.Props>

/** A visually hidden `<div>` holding the polite and assertive regions `announce()` writes into. */
export function LiveAnnouncer(componentProps: LiveAnnouncer.Props) {
  return (
    <Root {...componentProps}>
      <parts.Polite />
      <parts.Assertive />
    </Root>
  )
}

export interface LiveAnnouncerState {}

export interface LiveAnnouncerProps extends BaseUIComponentProps<'div', LiveAnnouncerState> {}

export namespace LiveAnnouncer {
  export type Props = LiveAnnouncerProps
  export type State = LiveAnnouncerState
}
