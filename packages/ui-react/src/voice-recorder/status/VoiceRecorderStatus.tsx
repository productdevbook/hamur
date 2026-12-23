'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { voiceRecorderParts } from '../root/VoiceRecorderRoot'

/**
 * The visually hidden live region where a stop, a pause and the time limit are announced. Place it
 * in the Root. Renders a `<div>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export const VoiceRecorderStatus =
  voiceRecorderParts.Status as unknown as React.ForwardRefExoticComponent<
    Omit<VoiceRecorderStatus.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface VoiceRecorderStatusState {}

export interface VoiceRecorderStatusProps extends BaseUIComponentProps<
  'div',
  VoiceRecorderStatusState
> {}

export namespace VoiceRecorderStatus {
  export type State = VoiceRecorderStatusState
  export type Props = VoiceRecorderStatusProps
}
