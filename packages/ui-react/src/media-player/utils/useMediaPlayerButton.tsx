'use client'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { getChildrenText } from '../../utils/childrenText'
import { useMediaPlayerInstance } from '../root/MediaPlayerRoot'

export interface MediaPlayerButtonProps<State>
  extends NativeButtonProps, BaseUIComponentProps<'button', State> {
  /**
   * Whether the button stays focusable while disabled.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

/** A media button's part, named by the text of its children or by `labels` (rows 19, 20). */
export function useMediaPlayerButton(
  componentProps: MediaPlayerButtonProps<any> & { amount?: number | undefined },
  part: string,
  slot: string,
) {
  const text = getChildrenText(componentProps.children)
  return usePart(
    useMediaPlayerInstance(part),
    slot,
    { ...componentProps, text } as UsePartProps,
    'button',
  )
}
