import { createComponent, createRenderEffect, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { toggleGroupPrimitive, toggleGroupTags } from '@hamur/ui-dom/toggle-group'
import type { ToggleGroupApi } from '@hamur/ui-core/toggle-group'
import { toolbarPrimitive } from '@hamur/ui-dom/toolbar'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import type {
  ActionDetails,
  ChangeEventDetails as CoreChangeEventDetails,
  ToggleGroupActionState,
  ToggleGroupState as CoreToggleGroupState,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useDirection } from '../internals/direction'
import { createParts, instanceContext } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { useOptionalToolbarRootContext, useToolbarGroupContext } from '../toolbar/context'

/** The group's Toolbar, Toolbar.Group and direction, written into the instance. */
const groupParent: RootCapability = (instance, _options, props) => {
  const toolbar = useOptionalToolbarRootContext()
  const toolbarGroup = useToolbarGroupContext()
  const direction = useDirection()
  const roving = (useContext(instanceContext(toolbarPrimitive))?.api as ToolbarApi | undefined)
    ?.roving
  const api = instance.api as ToggleGroupApi & { setRtl(rtl: boolean): void }
  const write = () =>
    untrack(() => {
      api.setToolbar(
        toolbar !== null,
        Boolean(toolbar?.disabled || toolbarGroup?.disabled),
        toolbar ? roving : undefined,
      )
      api.setRtl(direction() === 'rtl')
    })
  write()
  createRenderEffect(
    () => [toolbar?.disabled, toolbarGroup?.disabled, direction()] as const,
    write,
    {
      defer: true,
    },
  )
  return { props }
}

const parts = createParts(toggleGroupPrimitive, toggleGroupTags, groupParent)

/**
 * Provides a shared state to a series of toggle buttons.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toggle Group](https://base-ui.com/react/components/toggle-group)
 */
export function ToggleGroup<Value extends string = string>(
  props: ToggleGroupProps<Value>,
): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export interface ToggleGroupState extends CoreToggleGroupState, ToggleGroupActionState {}

export type ToggleGroupChangeEventReason = 'none'
export type ToggleGroupChangeEventDetails = CoreChangeEventDetails<ToggleGroupChangeEventReason>

export interface ToggleGroupProps<Value extends string = string>
  extends
    PartProps<ToggleGroupState>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'onChange' | 'class' | 'style' | 'ref' | 'children' | 'defaultValue' | 'value'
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
    | ((groupValue: Value[], eventDetails: ToggleGroupChangeEventDetails) => void)
    | undefined
  /**
   * An async function run after `onValueChange` with the new value and its details, which carry a
   * `signal`. While its promise is pending, the group shows the new value and has `data-pending`;
   * when it rejects, the group shows the last confirmed value again.
   */
  valueChangeAction?:
    | ((groupValue: Value[], eventDetails: ActionDetails<ToggleGroupChangeEventDetails>) => unknown)
    | undefined
  /**
   * Called with the reason when `valueChangeAction` fails.
   * Without it, the error is reported with `reportError`.
   */
  onActionError?:
    | ((error: unknown, eventDetails: ToggleGroupChangeEventDetails) => void)
    | undefined
  /**
   * Whether the toggle group should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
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

export namespace ToggleGroup {
  export type State = ToggleGroupState
  export type Props<Value extends string = string> = ToggleGroupProps<Value>
  export type ChangeEventReason = ToggleGroupChangeEventReason
  export type ChangeEventDetails = ToggleGroupChangeEventDetails
}
