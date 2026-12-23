import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { voiceRecorderParts } from './VoiceRecorderRoot'

/**
 * The recording to play, rendered only while there is one. Use it as the `render` of a
 * `MediaPlayer.Media` for the controls. Renders an `<audio>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderAudio(props: VoiceRecorderAudioProps): JSX.Element {
  return createComponent(voiceRecorderParts.Audio, props as never)
}

export interface VoiceRecorderAudioState {}

export interface VoiceRecorderAudioProps
  extends
    PartProps<VoiceRecorderAudioState>,
    Omit<JSX.AudioHTMLAttributes<HTMLAudioElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace VoiceRecorderAudio {
  export type State = VoiceRecorderAudioState
  export type Props = VoiceRecorderAudioProps
}
