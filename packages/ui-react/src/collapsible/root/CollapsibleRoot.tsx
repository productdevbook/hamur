'use client'
import type * as React from 'react'
import * as ReactDOM from 'react-dom'
import {
  collapsiblePrimitive,
  collapsibleTags,
  getCollapsiblePanelAnimationOverride,
} from '@hamur/ui-dom/collapsible'
import { createParts, instanceContext, usePart, useRootInstance } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { resolveStyle } from '../../utils/resolveStyle'

const collapsibleParts = createParts(collapsiblePrimitive, collapsibleTags)
const Root = collapsibleParts.Root as React.FC<CollapsibleRoot.Props & { renderer: object }>
const RENDERER = { flushSync: ReactDOM.flushSync }

/**
 * Groups all parts of the collapsible.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Collapsible](https://base-ui.com/react/components/collapsible)
 */
export function CollapsibleRoot(componentProps: CollapsibleRoot.Props) {
  return <Root {...componentProps} renderer={RENDERER} />
}

export interface CollapsibleRootState {
  /**
   * Whether the collapsible panel is currently open.
   */
  open: boolean
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  transitionStatus: TransitionStatus
}

export interface CollapsibleRootProps extends BaseUIComponentProps<'div', CollapsibleRootState> {
  /**
   * Whether the collapsible panel is currently open.
   *
   * To render an uncontrolled collapsible, use the `defaultOpen` prop instead.
   */
  open?: boolean | undefined
  /**
   * Whether the collapsible panel is initially open.
   *
   * To render a controlled collapsible, use the `open` prop instead.
   * @default false
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the panel is opened or closed.
   */
  onOpenChange?:
    | ((open: boolean, eventDetails: CollapsibleRootChangeEventDetails) => void)
    | undefined
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
}

export type CollapsibleRootChangeEventReason = typeof REASONS.triggerPress | typeof REASONS.none
export type CollapsibleRootChangeEventDetails =
  BaseUIChangeEventDetails<CollapsibleRootChangeEventReason>

export namespace CollapsibleRoot {
  export type State = CollapsibleRootState
  export type Props = CollapsibleRootProps
  export type ChangeEventReason = CollapsibleRootChangeEventReason
  export type ChangeEventDetails = CollapsibleRootChangeEventDetails
}

/**
 * A button that opens and closes the collapsible panel.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Collapsible](https://base-ui.com/react/components/collapsible)
 */
export const CollapsibleTrigger = collapsibleParts.Trigger as unknown as (
  props: CollapsibleTrigger.Props,
) => React.JSX.Element

export interface CollapsibleTriggerState extends CollapsibleRootState {}

export interface CollapsibleTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', CollapsibleTriggerState> {}

export namespace CollapsibleTrigger {
  export type State = CollapsibleTriggerState
  export type Props = CollapsibleTriggerProps
}

/**
 * A panel with the collapsible contents.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Collapsible](https://base-ui.com/react/components/collapsible)
 */
export function CollapsiblePanel(componentProps: CollapsiblePanel.Props) {
  const instance = useRootInstance(instanceContext(collapsiblePrimitive), 'Collapsible')
  const { style } = componentProps
  const props: UsePartProps = {
    ...componentProps,
    // The temporary `animation-name: none` wins over the author's inline styles.
    style: (state: CollapsiblePanelState) => {
      const override = getCollapsiblePanelAnimationOverride(instance)
      const own = resolveStyle(style, state)
      return override ? { ...own, ...override } : own
    },
  }
  // An empty or undefined `id` takes the generated one, in its place, as upstream's panel did.
  if (!props.id) delete props.id
  return usePart(instance, 'panel', props, collapsibleTags.panel)
}

export interface CollapsiblePanelState extends CollapsibleRootState {
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface CollapsiblePanelProps extends BaseUIComponentProps<'div', CollapsiblePanelState> {
  /**
   * Allows the browser's built-in page search to find and expand the panel contents.
   *
   * Overrides the `keepMounted` prop and uses `hidden="until-found"`
   * to hide the element without removing it from the DOM.
   *
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while the panel is hidden.
   * This prop is ignored when `hiddenUntilFound` is used.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace CollapsiblePanel {
  export type State = CollapsiblePanelState
  export type Props = CollapsiblePanelProps
}
