import { createTextVNode } from 'vue'
import type { VNode } from 'vue'
import type {
  ReasoningDisclosureDurationChangeEventDetails,
  ReasoningDisclosureOpenChangeEventDetails,
  ReasoningDisclosureRunStatus,
} from '@hamur/ui-core'
import {
  getReasoningDisclosurePanelAnimationOverride,
  reasoningDisclosurePrimitive,
  reasoningDisclosureTags,
  reasoningDisclosureTimeText,
} from '@hamur/ui-dom/reasoning-disclosure'
import { panelLifeOf } from '../collapsible/panelLife'
import { createParts, useOption } from '../primitive'
import type { PartLife, Parts } from '../primitive'

export type { ReasoningDisclosureLabels, ReasoningDisclosureRunStatus } from '@hamur/ui-core'

export interface ReasoningDisclosureRootState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
}
export interface ReasoningDisclosureTriggerState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  /** Whether the trigger or the component is disabled. */
  disabled: boolean
}
export interface ReasoningDisclosureTimeState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
}
export interface ReasoningDisclosurePanelState {
  /** Where the work the block shows stands. */
  status: ReasoningDisclosureRunStatus
  /** Whether the panel is currently open. */
  open: boolean
  transitionStatus: 'starting' | 'ending' | 'idle' | undefined
}
export interface ReasoningDisclosureViewportState {
  /** Whether the viewport stays at its end. */
  following: boolean
  /** Whether the viewport is scrolled to its start. */
  atStart: boolean
}
export interface ReasoningDisclosureStatusState {}

export type ReasoningDisclosureRootOpenChangeEventReason =
  ReasoningDisclosureOpenChangeEventDetails['reason']
export type ReasoningDisclosureRootOpenChangeEventDetails =
  ReasoningDisclosureOpenChangeEventDetails
export type ReasoningDisclosureRootDurationChangeEventDetails =
  ReasoningDisclosureDurationChangeEventDetails

const timeLife: PartLife = (instance) => {
  const text = useOption(instance, reasoningDisclosureTimeText)
  return {
    children: (slot) => slot ?? (() => [createTextVNode(text.value)] as unknown as VNode[]),
  }
}

const panelLife = panelLifeOf(
  getReasoningDisclosurePanelAnimationOverride,
  (_, props) => props.hiddenUntilFound,
)

const lives = {
  time: timeLife,
  panel: panelLife,
}

/** The parts of a Reasoning Disclosure, written out so that a declaration file names them. */
export type ReasoningDisclosureParts = Parts<
  typeof reasoningDisclosurePrimitive,
  typeof reasoningDisclosureTags,
  {},
  typeof lives
>

const parts: ReasoningDisclosureParts = createParts(
  reasoningDisclosurePrimitive,
  reasoningDisclosureTags,
  undefined,
  lives,
)

/**
 * Groups the parts of a block that opens while output streams in and closes when it is done.
 * Renders a `<div>` element.
 */
export const ReasoningDisclosureRoot = parts.Root
/**
 * A button that opens and closes the panel. Its label is yours.
 * Renders a `<button>` element.
 */
export const ReasoningDisclosureTrigger = parts.Trigger
/**
 * How long the work has taken, in words; empty when it is not known. Place it inside the trigger.
 * Renders a `<span>` element.
 */
export const ReasoningDisclosureTime = parts.Time
/**
 * The panel with the output.
 * Renders a `<div>` element.
 */
export const ReasoningDisclosurePanel = parts.Panel
/**
 * A scroll container inside the panel that stays at its end while the work runs, until the reader
 * scrolls back. Without it the panel grows.
 * Renders a `<div>` element.
 */
export const ReasoningDisclosureViewport = parts.Viewport
/**
 * The visually hidden live region that says once that the work has ended. Place it outside the
 * trigger and the panel, and leave it out inside a log.
 * Renders a `<div>` element.
 */
export const ReasoningDisclosureStatus = parts.Status

export const ReasoningDisclosure = {
  Root: ReasoningDisclosureRoot,
  Trigger: ReasoningDisclosureTrigger,
  Time: ReasoningDisclosureTime,
  Panel: ReasoningDisclosurePanel,
  Viewport: ReasoningDisclosureViewport,
  Status: ReasoningDisclosureStatus,
}
