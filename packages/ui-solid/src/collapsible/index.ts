export * as Collapsible from './index.parts'
export type {
  CollapsibleRootChangeEventDetails,
  CollapsibleRootChangeEventReason,
  CollapsibleRootProps,
  CollapsibleRootState,
} from './CollapsibleRoot'
export type { CollapsibleTriggerProps, CollapsibleTriggerState } from './CollapsibleTrigger'
export type { CollapsiblePanelProps, CollapsiblePanelState } from './CollapsiblePanel'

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
