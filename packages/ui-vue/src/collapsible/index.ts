import type { CollapsibleChangeEventDetails } from '@hamur/ui-core'
import {
  collapsiblePrimitive,
  collapsibleTags,
  getCollapsiblePanelAnimationOverride,
} from '@hamur/ui-dom/collapsible'
import { createBareParts } from '../primitive'
import { panelLifeOf } from './panelLife'
import type { IdleTransitionStatus } from '../internals'

export {
  CollapsibleKey,
  useCollapsiblePanel,
  useCollapsibleRoot,
  useCollapsibleRootContext,
} from './hooks'
export type { CollapsibleContext } from './hooks'

export type CollapsibleRootChangeEventDetails = CollapsibleChangeEventDetails
export type CollapsibleRootChangeEventReason = CollapsibleChangeEventDetails['reason']

export interface CollapsibleRootState {
  /** Whether the collapsible panel is currently open. */
  open: boolean
  /** Whether the component should ignore user interaction. */
  disabled: boolean
  transitionStatus: IdleTransitionStatus
}
export type CollapsibleTriggerState = CollapsibleRootState
export interface CollapsiblePanelState extends CollapsibleRootState {
  transitionStatus: IdleTransitionStatus
}

export const CollapsibleRootDataAttributes = {
  /** Present when the collapsible is open. */
  open: 'data-open',
  /** Present when the collapsible is closed. */
  closed: 'data-closed',
  /** Present when the collapsible begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the collapsible is animating out. */
  endingStyle: 'data-ending-style',
} as const

export const CollapsibleTriggerDataAttributes = {
  ...CollapsibleRootDataAttributes,
  /** Present when the collapsible panel is open. */
  panelOpen: 'data-panel-open',
  /** Present when the trigger or the collapsible is disabled. */
  disabled: 'data-disabled',
} as const

export const CollapsiblePanelDataAttributes = {
  /** Present when the collapsible panel is open. */
  open: 'data-open',
  /** Present when the collapsible panel is closed. */
  closed: 'data-closed',
  /** Present when the panel begins animating in. */
  startingStyle: 'data-starting-style',
  /** Present when the panel is animating out. */
  endingStyle: 'data-ending-style',
} as const

export const CollapsiblePanelCssVariables = {
  /** The collapsible panel's height. */
  collapsiblePanelHeight: '--collapsible-panel-height',
  /** The collapsible panel's width. */
  collapsiblePanelWidth: '--collapsible-panel-width',
} as const

const panelLife = panelLifeOf(
  getCollapsiblePanelAnimationOverride,
  (_, props) => props.hiddenUntilFound,
)

const parts = createBareParts(collapsiblePrimitive, collapsibleTags, undefined, {
  panel: panelLife,
})

/** Groups all parts of the collapsible. Renders a `<div>` element. */
export const CollapsibleRoot = parts.Root

/** A button that opens and closes the collapsible panel. Renders a `<button>` element. */
export const CollapsibleTrigger = parts.Trigger

/** A panel with the collapsible contents. Renders a `<div>` element. */
export const CollapsiblePanel = parts.Panel

export const Collapsible = {
  Root: CollapsibleRoot,
  Trigger: CollapsibleTrigger,
  Panel: CollapsiblePanel,
}
