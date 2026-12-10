import { useContext } from 'solid-js'
import { MENUBAR_ERROR } from '@hamur/ui-dom/popups/menubar'
import type { MenubarContextValue } from '@hamur/ui-dom/popups/menubar'
import { MenubarContext } from '../menu/context'

export { Menubar } from './Menubar'
export type { MenubarContextValue, MenubarProps, MenubarState } from './Menubar'

/** The nearest `Menubar`'s context. Throws outside one unless `optional` is set. */
export function useMenubarContext(optional?: false): MenubarContextValue
export function useMenubarContext(optional: true): MenubarContextValue | undefined
export function useMenubarContext(optional?: boolean) {
  const context = useContext(MenubarContext) as MenubarContextValue | null
  if (context == null && !optional) {
    throw new Error(MENUBAR_ERROR)
  }
  return context ?? undefined
}
