import { InjectionToken, inject } from '@angular/core'
import type { ToolbarOrientation } from '@hamur/ui-core'

/** What a toolbar shares with its parts (upstream's `ToolbarRootContext`). */
export interface ToolbarRootContextValue {
  disabled(): boolean
  orientation(): ToolbarOrientation
}

/** What a toolbar group shares with its items (upstream's `ToolbarGroupContext`). */
export interface ToolbarGroupContextValue {
  disabled(): boolean
}

export const TOOLBAR_ROOT = new InjectionToken<ToolbarRootContextValue>('BaseUiToolbarRoot')
export const TOOLBAR_GROUP = new InjectionToken<ToolbarGroupContextValue>('BaseUiToolbarGroup')

/** The nearest toolbar; throws outside one unless `optional`. */
export function injectToolbarRootContext(optional?: false): ToolbarRootContextValue
export function injectToolbarRootContext(optional: true): ToolbarRootContextValue | null
export function injectToolbarRootContext(optional?: boolean) {
  const context = inject(TOOLBAR_ROOT, { optional: true })
  if (context === null && !optional) {
    throw new Error(
      'Base UI: ToolbarRootContext is missing. Toolbar parts must be placed within <Toolbar.Root>.',
    )
  }
  return context
}

export function injectToolbarGroupContext() {
  return inject(TOOLBAR_GROUP, { optional: true })
}
