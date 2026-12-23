'use client'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { getChildrenText } from '../../utils/childrenText'
import { useVoiceRecorderInstance } from '../root/VoiceRecorderRoot'
import type { VoiceRecorderRootState } from '../root/VoiceRecorderRoot'

export interface VoiceRecorderButtonState extends VoiceRecorderRootState {
  /**
   * Whether a press of the button does nothing.
   */
  disabled: boolean
}

export interface VoiceRecorderButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', VoiceRecorderButtonState> {
  /**
   * Whether the button stays focusable while a press of it does nothing.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

/** A recorder button, named by the text of its children or by `labels`. */
export function useVoiceRecorderButton(
  componentProps: VoiceRecorderButtonProps,
  slot: 'trigger' | 'pause' | 'cancel',
) {
  const text = getChildrenText(componentProps.children)
  return usePart(
    useVoiceRecorderInstance(),
    slot,
    { ...componentProps, text } as UsePartProps,
    'button',
  )
}
