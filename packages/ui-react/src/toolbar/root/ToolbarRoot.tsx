'use client'
import * as React from 'react'
import {
  rovingCompositeList,
  rovingCompositeRoot,
  rovingSubscribe,
} from '@hamur/ui-dom/roving-focus'
import { toolbarPrimitive, toolbarTags } from '@hamur/ui-dom/toolbar'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import {
  createParts,
  holdWrites,
  instanceContext,
  usePart,
  useRootInstance,
} from '../../internals/primitive'
import type { RootCapability, UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, Orientation as BaseOrientation } from '../../internals/types'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { CompositeRootContext } from '../../internals/composite/root/CompositeRootContext'
import { CompositeListContext } from '../../internals/composite/list/CompositeListContext'
import { ToolbarContext, useToolbarGroupContext } from './ToolbarRootContext'

/** The direction, and the contexts the components inside a Toolbar read. */
const toolbarRoot: RootCapability = (instance, _options, props) => {
  const api = instance.api as ToolbarApi
  const rtl = useDirection() === 'rtl'
  holdWrites(instance, () => api.setRtl(rtl))
  const { roving } = api
  const read = () => roving.highlightedIndex
  const index = React.useSyncExternalStore(rovingSubscribe(roving), read, read)
  const { disabled = false, orientation } = instance.options as ToolbarRootProps
  const toolbar = React.useMemo(
    () => ({ disabled, orientation: orientation! }),
    [disabled, orientation],
  )
  const children = React.createElement(
    ToolbarContext.Provider,
    { value: toolbar },
    React.createElement(
      CompositeRootContext.Provider,
      { value: rovingCompositeRoot(roving, index) },
      React.createElement(
        CompositeListContext.Provider,
        { value: rovingCompositeList(roving) },
        props.children as React.ReactNode,
      ),
    ),
  )
  return { props: { ...props, children } }
}

export const toolbarParts = createParts(toolbarPrimitive, toolbarTags, toolbarRoot)
const InstanceContext = instanceContext(toolbarPrimitive)

/** An item part: its key and its Toolbar.Group's disabled state are the renderer's. */
export function useToolbarItem(slot: string, props: object, tag: string) {
  const instance = useRootInstance(InstanceContext, 'Toolbar')
  const groupDisabled = useToolbarGroupContext()?.disabled
  const own: UsePartProps = { ...props, partKey: React.useId(), groupDisabled }
  return usePart(instance, slot, own, tag)
}

export const useToolbarInstance = () => useRootInstance(InstanceContext, 'Toolbar')

/**
 * A container for grouping a set of controls, such as buttons, toggle groups, or menus.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export const ToolbarRoot = toolbarParts.Root as unknown as (
  props: ToolbarRoot.Props & React.RefAttributes<HTMLDivElement>,
) => React.JSX.Element

export interface ToolbarRootItemMetadata {
  disabled: boolean
  focusableWhenDisabled: boolean
}

export type ToolbarRootOrientation = BaseOrientation

export interface ToolbarRootState {
  /**
   * Whether the component is disabled.
   */
  disabled: boolean
  /**
   * The component orientation.
   */
  orientation: ToolbarRoot.Orientation
}

export interface ToolbarRootProps extends BaseUIComponentProps<'div', ToolbarRootState> {
  disabled?: boolean | undefined
  /**
   * The orientation of the toolbar.
   * @default 'horizontal'
   */
  orientation?: ToolbarRoot.Orientation | undefined
  /**
   * If `true`, using keyboard navigation will wrap focus to the other end of the toolbar once the end is reached.
   *
   * @default true
   */
  loopFocus?: boolean | undefined
}

export namespace ToolbarRoot {
  export type ItemMetadata = ToolbarRootItemMetadata
  export type Orientation = ToolbarRootOrientation
  export type State = ToolbarRootState
  export type Props = ToolbarRootProps
}
