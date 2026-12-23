import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { withChildrenText } from '../internals/triggerText'
import { useVoiceRecorderInstance } from './VoiceRecorderRoot'
import type { VoiceRecorderRootState } from './VoiceRecorderRoot'

export interface VoiceRecorderButtonState extends VoiceRecorderRootState {
  /**
   * Whether a press of the button does nothing.
   */
  disabled: boolean
}

export interface VoiceRecorderButtonProps
  extends
    PartProps<VoiceRecorderButtonState>,
    Omit<JSX.ButtonHTMLAttributes<HTMLButtonElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the button stays focusable while a press of it does nothing.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it via the `render`
   * prop.
   * @default true
   */
  nativeButton?: boolean | undefined
}

/** A recorder button, named by the text of its children or by `labels`. */
export function useVoiceRecorderButton(
  props: VoiceRecorderButtonProps,
  slot: 'trigger' | 'pause' | 'cancel',
): JSX.Element {
  const instance = useVoiceRecorderInstance()
  return usePart(instance, slot, withChildrenText(props, instance, slot) as UsePartProps, 'button')
}
