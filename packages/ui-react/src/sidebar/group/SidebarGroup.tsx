'use client'
import type * as React from 'react'
import * as ReactDOM from 'react-dom'
import { sidebarGroupPrimitive, sidebarGroupTags, sidebarPrimitive } from '@hamur/ui-dom/sidebar'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import type { BaseUIChangeEventDetails } from '../../internals/createBaseUIEventDetails'
import type { REASONS } from '../../internals/reasons'

export const sidebarGroupParts = createParts(sidebarGroupPrimitive, sidebarGroupTags)
const GroupRoot = sidebarGroupParts.Root as React.FC<
  SidebarGroup.Props & { sidebar: unknown; renderer: object }
>
const RENDERER = { flushSync: ReactDOM.flushSync }

/**
 * A group of the sidebar, named by its GroupLabel. With a GroupTrigger it shows and hides its
 * GroupContent; in the rail its content always shows.
 * Renders a `<div>` element.
 */
export function SidebarGroup(componentProps: SidebarGroup.Props) {
  const sidebar = useRootInstance(instanceContext(sidebarPrimitive), 'Sidebar')
  return <GroupRoot {...componentProps} sidebar={sidebar} renderer={RENDERER} />
}

export interface SidebarGroupState {
  /**
   * Whether the group shows its content.
   */
  open: boolean
  /**
   * Whether the sidebar is the rail.
   */
  rail: boolean
}

export interface SidebarGroupProps extends BaseUIComponentProps<'div', SidebarGroupState> {
  /**
   * Whether the group shows its content, when it has a GroupTrigger. Use when controlled.
   */
  open?: boolean | undefined
  /**
   * Whether the group initially shows its content.
   * @default true
   */
  defaultOpen?: boolean | undefined
  /**
   * Event handler called when the GroupTrigger shows or hides the content.
   */
  onOpenChange?: ((open: boolean, eventDetails: SidebarGroupChangeEventDetails) => void) | undefined
}

export type SidebarGroupChangeEventReason = typeof REASONS.triggerPress | typeof REASONS.none
export type SidebarGroupChangeEventDetails = BaseUIChangeEventDetails<SidebarGroupChangeEventReason>

export namespace SidebarGroup {
  export type State = SidebarGroupState
  export type Props = SidebarGroupProps
  export type ChangeEventReason = SidebarGroupChangeEventReason
  export type ChangeEventDetails = SidebarGroupChangeEventDetails
}

/**
 * The name of the group. Render it as a heading with `render` where the page's outline needs one.
 * Renders a `<div>` element.
 */
export const SidebarGroupLabel = sidebarGroupParts.Label as unknown as (
  props: SidebarGroupLabel.Props,
) => React.JSX.Element

export interface SidebarGroupLabelProps extends BaseUIComponentProps<'div', SidebarGroupState> {}

export namespace SidebarGroupLabel {
  export type State = SidebarGroupState
  export type Props = SidebarGroupLabelProps
}

/**
 * A button that shows and hides the group's content. Hidden in the rail.
 * Renders a `<button>` element.
 */
export const SidebarGroupTrigger = sidebarGroupParts.Trigger as unknown as (
  props: SidebarGroupTrigger.Props,
) => React.JSX.Element

export interface SidebarGroupTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SidebarGroupState> {}

export namespace SidebarGroupTrigger {
  export type State = SidebarGroupState
  export type Props = SidebarGroupTriggerProps
}

/**
 * The items of the group, hidden while the group is closed.
 * Renders a `<div>` element.
 */
export const SidebarGroupContent = sidebarGroupParts.Content as unknown as (
  props: SidebarGroupContent.Props,
) => React.JSX.Element

export interface SidebarGroupContentProps extends BaseUIComponentProps<'div', SidebarGroupState> {
  /**
   * Allows the browser's built-in page search to find and expand the hidden items.
   * @default true
   */
  hiddenUntilFound?: boolean | undefined
  /**
   * Whether to keep the element in the DOM while it is hidden.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export namespace SidebarGroupContent {
  export type State = SidebarGroupState
  export type Props = SidebarGroupContentProps
}

/**
 * A button for an action of the group, such as adding an item.
 * Renders a `<button>` element.
 */
export const SidebarGroupAction = sidebarGroupParts.Action as unknown as (
  props: SidebarGroupAction.Props,
) => React.JSX.Element

export interface SidebarGroupActionProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SidebarGroupState> {}

export namespace SidebarGroupAction {
  export type State = SidebarGroupState
  export type Props = SidebarGroupActionProps
}
