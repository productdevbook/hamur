import { createComponent, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PromptInputSubmitFunction } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { parts } from './PromptInputRoot'

/**
 * The button that sends the message, and stops the reply while it is pending or streaming. Named
 * by its text, else by `labels.send` and `labels.stop`; it is never natively disabled, so it
 * stays focusable.
 * Renders a `<button>` element.
 */
export function PromptInputSubmit(props: PromptInputSubmitProps): JSX.Element {
  // The type follows what a press does: `submit` to send, `button` to stop.
  return createComponent(parts.Submit, omit(props as Record<string, unknown>, 'type') as never)
}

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

export interface PromptInputSubmitProps
  extends
    PartProps<PromptInputSubmitState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'type' | 'disabled'
    > {
  /**
   * Whether sending is blocked, by Enter too: while files upload, for example.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace PromptInputSubmit {
  export type Props = PromptInputSubmitProps
  export type State = PromptInputSubmitState
}
