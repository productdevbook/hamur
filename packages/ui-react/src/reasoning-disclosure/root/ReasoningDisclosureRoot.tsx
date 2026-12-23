'use client'
import type * as React from 'react'
import * as ReactDOM from 'react-dom'
import type {
  ReasoningDisclosureDurationChangeEventDetails,
  ReasoningDisclosureLabels,
  ReasoningDisclosureOpenChangeEventDetails,
  ReasoningDisclosureRunStatus,
} from '@hamur/ui-core'
import {
  reasoningDisclosurePrimitive,
  reasoningDisclosureTags,
} from '@hamur/ui-dom/reasoning-disclosure'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export const reasoningDisclosureParts = createParts(
  reasoningDisclosurePrimitive,
  reasoningDisclosureTags,
)

/** The Root's instance; a part outside a Root throws. */
export const useReasoningDisclosureInstance = () =>
  useRootInstance(instanceContext(reasoningDisclosurePrimitive), 'ReasoningDisclosure')

const Root = reasoningDisclosureParts.Root as React.FC<
  ReasoningDisclosureRoot.Props & { renderer: object }
>
const RENDERER = { flushSync: ReactDOM.flushSync }

/**
 * Groups the parts of a block that opens while output streams in and closes when it is done.
 * Renders a `<div>` element.
 */
export function ReasoningDisclosureRoot(componentProps: ReasoningDisclosureRoot.Props) {
  return <Root {...componentProps} renderer={RENDERER} />
}

export interface ReasoningDisclosureRootState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
}

export type ReasoningDisclosureRootOpenChangeEventReason =
  ReasoningDisclosureOpenChangeEventDetails['reason']
export type ReasoningDisclosureRootOpenChangeEventDetails =
  ReasoningDisclosureOpenChangeEventDetails
export type ReasoningDisclosureRootDurationChangeEventDetails =
  ReasoningDisclosureDurationChangeEventDetails

export interface ReasoningDisclosureRootProps extends Omit<
  BaseUIComponentProps<'div', ReasoningDisclosureRootState>,
  'onDurationChange'
> {
  /**
   * Where the work stands: `running` while output streams in, then `done` or `error`.
   * @default 'done'
   */
  status?: ReasoningDisclosureRunStatus | undefined
  /**
   * Whether the panel is currently open.
   *
   * To render an uncontrolled block, use the `defaultOpen` prop instead.
   */
  open?: boolean | undefined
  /**
   * Whether the panel is initially open.
   *
   * To render a controlled block, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the panel is opened or closed. A run asks with the reasons
   * `run-start` and `run-end`.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: ReasoningDisclosureRootOpenChangeEventDetails) => void)
    | undefined
  /**
   * Whether the panel opens when `status` becomes `running`, unless the reader has opened or
   * closed it before.
   * @default true
   */
  openWhileRunning?: boolean | undefined
  /**
   * Whether a panel that opened by itself closes when `status` becomes `done`. It stays open on
   * `error`, and once the reader has pressed the trigger, focused or selected something in the panel
   * or scrolled back in the viewport.
   * @default true
   */
  closeWhenDone?: boolean | undefined
  /**
   * How long the panel stays open after the work is done, in milliseconds.
   * @default 1000
   */
  closeDelay?: number | undefined
  /**
   * How long the work took, in milliseconds, when it is known: a stored message shows its time
   * this way. It wins over the measured time.
   */
  duration?: number | undefined
  /**
   * When the work started, in milliseconds since the epoch, for a run that began before the
   * component was mounted.
   */
  startedAt?: number | undefined
  /**
   * Event handler called once when a run ends, with its measured time in milliseconds.
   */
  onDurationChange?:
    | ((duration: number, eventDetails: ReasoningDisclosureRootDurationChangeEventDetails) => void)
    | undefined
  /**
   * The texts announced when a run ends, in English by default. `{time}` is replaced; an empty
   * text announces nothing.
   */
  labels?: Partial<ReasoningDisclosureLabels> | undefined
  /**
   * The locale of the time. Defaults to the runtime locale.
   */
  locale?: Intl.LocalesArgument | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace ReasoningDisclosureRoot {
  export type State = ReasoningDisclosureRootState
  export type Props = ReasoningDisclosureRootProps
  export type RunStatus = ReasoningDisclosureRunStatus
  export type Labels = ReasoningDisclosureLabels
  export type OpenChangeEventReason = ReasoningDisclosureRootOpenChangeEventReason
  export type OpenChangeEventDetails = ReasoningDisclosureRootOpenChangeEventDetails
  export type DurationChangeEventDetails = ReasoningDisclosureRootDurationChangeEventDetails
}
