'use client'
import * as React from 'react'
import { setActionScope } from '@hamur/ui-core/action'
import type { ActionDetails } from '@hamur/ui-core/action'
import type { ToggleGroupApi } from '@hamur/ui-core/toggle-group'
import { toggleGroupPrimitive, toggleGroupTags } from '@hamur/ui-dom/toggle-group'
import { toolbarPrimitive } from '@hamur/ui-dom/toolbar'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import { createParts, holdWrites, instanceContext } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { BaseUIComponentProps, Orientation } from '../internals/types'
import { useDirection } from '../internals/direction-context/DirectionContext'
import { useToolbarGroupContext, useToolbarRootContext } from '../toolbar/root/ToolbarRootContext'
import type { BaseUIChangeEventDetails } from '../internals/createBaseUIEventDetails'
import type { REASONS } from '../internals/reasons'

/**
 * The group's Toolbar (whose roving focus its toggles join), Toolbar.Group and direction, written
 * into the instance in render.
 */
const groupParent: RootCapability = (instance, _options, props) => {
  const toolbar = useToolbarRootContext(true)
  const toolbarGroup = useToolbarGroupContext()
  const roving = (React.useContext(instanceContext(toolbarPrimitive))?.api as ToolbarApi)?.roving
  const rtl = useDirection() === 'rtl'
  holdWrites(instance, () => {
    const api = instance.api as ToggleGroupApi & { setRtl(rtl: boolean): void }
    api.setToolbar(
      toolbar !== undefined,
      Boolean(toolbar?.disabled || toolbarGroup?.disabled),
      toolbar && roving,
    )
    api.setRtl(rtl)
  })
  return { props }
}

const parts = createParts(toggleGroupPrimitive, toggleGroupTags, groupParent)
parts.Root.displayName = 'ToggleGroup'

// An action prop runs in a Transition, as React's `*Action` props do (decision 210, row 18).
setActionScope(React.startTransition)

/**
 * Provides a shared state to a series of toggle buttons.
 *
 * Documentation: [Base UI Toggle Group](https://base-ui.com/react/components/toggle-group)
 */
export const ToggleGroup = parts.Root as unknown as {
  <Value extends string>(
    props: ToggleGroup.Props<Value> & React.RefAttributes<HTMLDivElement>,
  ): React.JSX.Element
}

export interface ToggleGroupState {
  /**
   * Whether the component should ignore user interaction.
   */
  disabled: boolean
  /**
   * When `false` only one item in the group can be pressed. If any item in
   * the group becomes pressed, the others will become unpressed.
   * When `true` multiple items can be pressed.
   * @default false
   */
  multiple: boolean
  /**
   * The orientation of the toggle group.
   */
  orientation: Orientation
  /**
   * Whether a `valueChangeAction` run is pending or waiting.
   */
  pending: boolean
  /**
   * The reason the last `valueChangeAction` run failed, until the next change starts.
   */
  actionError: unknown
}

export interface ToggleGroupProps<Value extends string> extends BaseUIComponentProps<
  'div',
  ToggleGroupState
> {
  /**
   * The pressed state of the toggle group represented by an array of
   * the values of all pressed toggle buttons.
   * This is the controlled counterpart of `defaultValue`.
   */
  value?: readonly Value[] | undefined
  /**
   * The pressed state of the toggle group represented by an array of
   * the values of all pressed toggle buttons.
   * This is the uncontrolled counterpart of `value`.
   */
  defaultValue?: readonly Value[] | undefined
  /**
   * Callback fired when the pressed states of the toggle group changes.
   */
  onValueChange?:
    | ((groupValue: Value[], eventDetails: ToggleGroup.ChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   * It runs inside `startTransition`.
   */
  valueChangeAction?:
    | ((
        groupValue: Value[],
        eventDetails: ActionDetails<ToggleGroup.ChangeEventDetails>,
      ) => unknown | Promise<unknown>)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: ToggleGroup.ChangeEventDetails) => void)
    | undefined
  /**
   * Whether the toggle group should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * @default 'horizontal'
   */
  orientation?: Orientation | undefined
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  /**
   * When `false` only one item in the group can be pressed. If any item in
   * the group becomes pressed, the others will become unpressed.
   * When `true` multiple items can be pressed.
   * @default false
   */
  multiple?: boolean | undefined
}

export type ToggleGroupChangeEventReason = typeof REASONS.none

export type ToggleGroupChangeEventDetails = BaseUIChangeEventDetails<ToggleGroup.ChangeEventReason>

export namespace ToggleGroup {
  export type State = ToggleGroupState
  export type Props<Value extends string = string> = ToggleGroupProps<Value>
  export type ChangeEventReason = ToggleGroupChangeEventReason
  export type ChangeEventDetails = ToggleGroupChangeEventDetails
}
