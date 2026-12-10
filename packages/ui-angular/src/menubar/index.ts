import { inject } from '@angular/core'
import { MENUBAR_ERROR } from '@hamur/ui-dom/popups/menubar'
import type { MenubarContextValue } from '@hamur/ui-dom/popups/menubar'
import { MENUBAR } from '../menu/context'
import { Menubar } from './parts'
import type { MenubarState } from './parts'

export { Menubar }
export type { MenubarContextValue, MenubarState }

/** The nearest `Menubar`'s context. Throws outside one unless `optional` is set. */
export function injectMenubarContext(optional?: false): MenubarContextValue
export function injectMenubarContext(optional: true): MenubarContextValue | undefined
export function injectMenubarContext(optional?: boolean): MenubarContextValue | undefined {
  const context: MenubarContextValue | undefined = inject(MENUBAR, { optional: true }) ?? undefined
  if (context === undefined && !optional) {
    throw new Error(MENUBAR_ERROR)
  }
  return context
}
