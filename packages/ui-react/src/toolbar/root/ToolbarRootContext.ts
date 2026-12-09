'use client'
import * as React from 'react'
import { toolbarPrimitive } from '@hamur/ui-dom/toolbar'
import { instanceContext, usePrimitive } from '../../internals/primitive'
import type { Orientation } from '../../internals/types'

export interface ToolbarRootContext {
  disabled: boolean
  orientation: Orientation
}

export interface ToolbarGroupContext {
  disabled: boolean
}

/** What Toolbar.Root provides to the components that read it (Menu, Select, ToggleGroup). */
export const ToolbarContext = React.createContext<ToolbarRootContext | undefined>(undefined)
export const ToolbarGroupContext = React.createContext<ToolbarGroupContext | undefined>(undefined)

/** Upstream's part tests render a part in a context holding a state: an instance of it. */
export const ToolbarRootContext = {
  Provider(props: { value: ToolbarRootContext; children?: React.ReactNode }) {
    const { disabled, orientation } = props.value
    const instance = usePrimitive(toolbarPrimitive, { disabled, orientation })
    const { Provider } = instanceContext(toolbarPrimitive)
    return React.createElement(
      Provider,
      { value: instance },
      React.createElement(ToolbarContext.Provider, { value: props.value }, props.children),
    )
  },
}

export function useToolbarRootContext(optional?: false): ToolbarRootContext
export function useToolbarRootContext(optional: true): ToolbarRootContext | undefined
export function useToolbarRootContext(optional?: boolean) {
  const context = React.useContext(ToolbarContext)
  if (context === undefined && !optional) {
    throw new Error(
      'Base UI: ToolbarRootContext is missing. Toolbar parts must be placed within <Toolbar.Root>.',
    )
  }

  return context
}

export function useToolbarGroupContext(): ToolbarGroupContext | undefined {
  return React.useContext(ToolbarGroupContext)
}
