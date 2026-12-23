'use client'
import type { VoiceRecorderError as VoiceRecorderErrorCode } from '@hamur/ui-core'
import { getVoiceRecorderErrorText } from '@hamur/ui-dom/voice-recorder'
import type { VoiceRecorderOptions, VoiceRecorderView } from '@hamur/ui-dom/voice-recorder'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useVoiceRecorderInstance } from '../root/VoiceRecorderRoot'

const selectText = (state: VoiceRecorderView, options: VoiceRecorderOptions) =>
  getVoiceRecorderErrorText(state, options)

/**
 * What went wrong, as an alert, only while there is an error; the children or the label of the
 * error. Renders a `<div>` element.
 *
 * Documentation: [Base UI Voice Recorder](https://base-ui.com/react/components/voice-recorder)
 */
export function VoiceRecorderError(componentProps: VoiceRecorderError.Props) {
  const instance = useVoiceRecorderInstance()
  const text = useSelect(instance, selectText)
  const children = componentProps.children ?? text
  return usePart(instance, 'error', { ...componentProps, children } as UsePartProps, 'div')
}

export interface VoiceRecorderErrorState {
  /**
   * The error.
   */
  error: VoiceRecorderErrorCode | null
}

export interface VoiceRecorderErrorProps extends BaseUIComponentProps<
  'div',
  VoiceRecorderErrorState
> {}

export namespace VoiceRecorderError {
  export type State = VoiceRecorderErrorState
  export type Props = VoiceRecorderErrorProps
}
