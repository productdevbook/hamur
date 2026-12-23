'use client'
import type * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { voiceRecorderParts } from '../root/VoiceRecorderRoot'

/**
 * The recording to play, rendered only while there is one. Use it as the `render` of a
 * `MediaPlayer.Media` for the controls. Renders an `<audio>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export const VoiceRecorderAudio =
  voiceRecorderParts.Audio as unknown as React.ForwardRefExoticComponent<
    Omit<VoiceRecorderAudio.Props, 'ref'> & React.RefAttributes<HTMLAudioElement>
  >

export interface VoiceRecorderAudioState {}

export interface VoiceRecorderAudioProps extends BaseUIComponentProps<
  'audio',
  VoiceRecorderAudioState
> {}

export namespace VoiceRecorderAudio {
  export type State = VoiceRecorderAudioState
  export type Props = VoiceRecorderAudioProps
}
