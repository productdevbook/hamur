import { getContext, setContext } from 'svelte'
import type { ToolbarOrientation } from '@hamur/ui-core'
import { toolbarPrimitive } from '@hamur/ui-dom/toolbar'
import { provideInstance, usePrimitive } from '../internals/primitive.svelte'

export interface ToolbarRootContext {
  readonly disabled: boolean
  readonly orientation: ToolbarOrientation
}

export interface ToolbarGroupContext {
  readonly disabled: boolean
}

const rootKey = Symbol('ToolbarRoot')
const groupKey = Symbol('ToolbarGroup')

export const provideToolbarContext = (context: ToolbarRootContext) => setContext(rootKey, context)

/** Upstream's part tests render a part in a context holding a state: an instance of it. */
export function setToolbarRootContext(context: ToolbarRootContext) {
  const options = () => ({ disabled: context.disabled, orientation: context.orientation })
  provideInstance(usePrimitive(toolbarPrimitive, options, 'toolbar-context'))
  provideToolbarContext(context)
}

export function useToolbarRootContext(optional?: false): ToolbarRootContext
export function useToolbarRootContext(optional: true): ToolbarRootContext | undefined
export function useToolbarRootContext(optional?: boolean) {
  const context = getContext<ToolbarRootContext | undefined>(rootKey)
  if (context === undefined && !optional) {
    throw new Error(
      'Base UI: ToolbarRootContext is missing. Toolbar parts must be placed within <Toolbar.Root>.',
    )
  }
  return context
}

export const setToolbarGroupContext = (context: ToolbarGroupContext) =>
  setContext(groupKey, context)

export const useToolbarGroupContext = () => getContext<ToolbarGroupContext | undefined>(groupKey)
