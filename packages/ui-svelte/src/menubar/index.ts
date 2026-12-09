import { getContext } from 'svelte'
import { MENUBAR_ERROR } from '@hamur/ui-dom/popups/menubar'
import type { MenubarContextValue } from '@hamur/ui-dom/popups/menubar'
import { MenubarContextKey } from '../menu/context.svelte'

export { Root as Menubar } from './parts/index.parts'
export type { MenubarProps, MenubarState } from './types'
export type { MenubarContextValue }

/** The nearest `Menubar`'s context. Throws outside one unless `optional` is set. */
export function useMenubarContext(optional?: false): MenubarContextValue
export function useMenubarContext(optional: true): MenubarContextValue | undefined
export function useMenubarContext(optional?: boolean) {
  const context = getContext<MenubarContextValue | undefined>(MenubarContextKey)
  if (context === undefined && !optional) {
    throw new Error(MENUBAR_ERROR)
  }
  return context
}
