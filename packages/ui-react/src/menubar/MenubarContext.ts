'use client'
import * as React from 'react'
import { MENUBAR_ERROR } from '@hamur/ui-dom/popups/menubar'
import type { MenubarContextValue } from '@hamur/ui-dom/popups/menubar'

/** What a Menubar's menus read: the instance's context (`MenubarApi.context`). */
export type MenubarContext = MenubarContextValue

export const MenubarContext = React.createContext<MenubarContext | null>(null)

export function useMenubarContext(optional?: false): MenubarContext
export function useMenubarContext(optional: true): MenubarContext | null
export function useMenubarContext(optional?: boolean) {
  const context = React.useContext(MenubarContext)
  if (context === null && !optional) {
    throw new Error(MENUBAR_ERROR)
  }
  return context
}
