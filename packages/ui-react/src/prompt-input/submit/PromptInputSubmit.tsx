'use client'
import type * as React from 'react'
import type { PromptInputSubmitFunction } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { parts } from '../root/PromptInputRoot'

const Submit = parts.Submit as unknown as React.FC<Record<string, unknown>>

/**
 * The button that sends the message, and stops the reply while it is pending or streaming. Named
 * by its text, else by `labels.send` and `labels.stop`; it is never natively disabled, so it
 * stays focusable.
 * Renders a `<button>` element.
 */
export const PromptInputSubmit = function PromptInputSubmit(props: PromptInputSubmit.Props) {
  // The type follows the function: `submit` to send, `button` to stop.
  const { type: _type, ...rest } = props as PromptInputSubmit.Props & { type?: unknown }
  return <Submit {...rest} />
} as unknown as React.ForwardRefExoticComponent<
  Omit<PromptInputSubmit.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface PromptInputSubmitState {
  /**
   * What a press does: `send`, or `stop` while the reply is pending or streaming.
   */
  action: PromptInputSubmitFunction
  /**
   * Whether the reply is pending or streaming.
   */
  busy: boolean
  /**
   * Whether a press does nothing: nothing to send, or nothing to stop.
   */
  disabled: boolean
}

export interface PromptInputSubmitProps extends Omit<
  BaseUIComponentProps<'button', PromptInputSubmitState>,
  'type' | 'disabled'
> {
  /**
   * Whether sending is blocked, by Enter too: while files upload, for example.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace PromptInputSubmit {
  export type State = PromptInputSubmitState
  export type Props = PromptInputSubmitProps
}
