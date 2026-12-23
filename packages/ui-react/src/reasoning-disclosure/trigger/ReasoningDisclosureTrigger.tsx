'use client'
import type * as React from 'react'
import type { ReasoningDisclosureRunStatus } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { reasoningDisclosureParts } from '../root/ReasoningDisclosureRoot'

/**
 * A button that opens and closes the panel. Its label is yours.
 * Renders a `<button>` element.
 */
export const ReasoningDisclosureTrigger =
  reasoningDisclosureParts.Trigger as unknown as React.ForwardRefExoticComponent<
    Omit<ReasoningDisclosureTrigger.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
  >

export interface ReasoningDisclosureTriggerState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  /** Whether the trigger or the component is disabled. */
  disabled: boolean
}

export interface ReasoningDisclosureTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', ReasoningDisclosureTriggerState> {}

export namespace ReasoningDisclosureTrigger {
  export type State = ReasoningDisclosureTriggerState
  export type Props = ReasoningDisclosureTriggerProps
}
