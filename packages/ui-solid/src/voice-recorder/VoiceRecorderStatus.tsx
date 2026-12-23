import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { voiceRecorderParts } from './VoiceRecorderRoot'

/**
 * The visually hidden live region where a stop, a pause and the time limit are announced. Place it
 * in the Root. Renders a `<div>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderStatus(props: VoiceRecorderStatusProps): JSX.Element {
  return createComponent(voiceRecorderParts.Status, props as never)
}

export interface VoiceRecorderStatusState {}

export interface VoiceRecorderStatusProps
  extends
    PartProps<VoiceRecorderStatusState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace VoiceRecorderStatus {
  export type State = VoiceRecorderStatusState
  export type Props = VoiceRecorderStatusProps
}
