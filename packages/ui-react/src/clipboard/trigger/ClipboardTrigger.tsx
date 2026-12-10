'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { getChildrenText } from '../../utils/childrenText'
import { clipboardParts } from '../root/ClipboardRoot'
import type { ClipboardRootState } from '../root/ClipboardRoot'

const Trigger = clipboardParts.Trigger as React.FC<ClipboardTrigger.Props & { text: string }>

/**
 * A button that copies the value. Its name stays the same in every status: its text, or "Copy"
 * when it has none, followed by the Label.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Clipboard](https://base-ui.com/react/components/clipboard)
 */
export function ClipboardTrigger(componentProps: ClipboardTrigger.Props) {
  const text = getChildrenText(componentProps.children, clipboardParts.Indicator)
  return <Trigger {...componentProps} text={text} />
}

export interface ClipboardTriggerState extends ClipboardRootState {}

export interface ClipboardTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ClipboardTriggerState> {
  /**
   * Whether the button stays focusable when disabled.
   * @default false
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace ClipboardTrigger {
  export type State = ClipboardTriggerState
  export type Props = ClipboardTriggerProps
}
