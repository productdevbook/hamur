import type { ToolbarOrientation } from '@hamur/ui-core'
import { createPartContext } from '../internals/context'

export interface ToolbarRootContext {
  readonly disabled: boolean
  readonly orientation: ToolbarOrientation
}

export interface ToolbarGroupContext {
  readonly disabled: boolean
}

const root = createPartContext<ToolbarRootContext>(
  'Base UI: ToolbarRootContext is missing. Toolbar parts must be placed within <Toolbar.Root>.',
)
const group = createPartContext<ToolbarGroupContext>('Base UI: ToolbarGroupContext is missing.')

export const ToolbarRootContextProvider = root.Context
/** The enclosing toolbar, or `null` outside one. */
export const useOptionalToolbarRootContext = root.useOptional

export const ToolbarGroupContextProvider = group.Context
/** The enclosing toolbar group, or `null` outside one. */
export const useToolbarGroupContext = group.useOptional
