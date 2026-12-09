import { inject } from 'vue'
import type { InjectionKey } from 'vue'
import type { ToolbarOrientation } from '@hamur/ui-core'

/** What the parts of a `Toolbar` read from its root. */
export interface ToolbarRootContextValue {
  readonly disabled: boolean
  readonly orientation: ToolbarOrientation
}

export const ToolbarRootKey: InjectionKey<ToolbarRootContextValue> = Symbol('ToolbarRoot')

/** The nearest toolbar's context, or `undefined` outside one. */
export function useOptionalToolbarRootContext() {
  return inject(ToolbarRootKey, undefined)
}

export function useToolbarRootContext() {
  const context = inject(ToolbarRootKey, undefined)
  if (context === undefined) {
    throw new Error(
      'Base UI: ToolbarRootContext is missing. Toolbar parts must be placed within <Toolbar.Root>.',
    )
  }
  return context
}

/** What the items of a `Toolbar.Group` read from it. */
export interface ToolbarGroupContextValue {
  readonly disabled: boolean
}

export const ToolbarGroupKey: InjectionKey<ToolbarGroupContextValue> = Symbol('ToolbarGroup')

/** The nearest `Toolbar.Group`'s context, or `undefined` outside one. */
export function useToolbarGroupContext() {
  return inject(ToolbarGroupKey, undefined)
}
