import { InjectionToken } from '@angular/core'
import type { Signal } from '@angular/core'
import type { FloatingTreeStore } from '@hamur/ui-dom/popups/floatingTree'
import type { MenubarContextValue } from '@hamur/ui-dom/popups/menubar'
import type { MenuFilterOptions } from '@hamur/ui-dom/menu'
import type { MenuStore } from './types'

export { MenuHandle, createMenuHandle } from '@hamur/ui-dom/menu'

type Update = string | undefined | ((current: string | undefined) => string | undefined)

/** Registers a group label's id with its group; a function form removes it again. */
export type MenuGroupRegister = (id: Update) => void

export interface MenuRadioGroupContext {
  /** The group's key, which its radio items name as theirs. */
  readonly key?: string | undefined
  readonly disabled: boolean
}

/** The group an item sits in, and the label it names. */
export interface MenuGroupState {
  readonly key: string
  readonly labelId: Signal<string | undefined>
  setLabelId(update: Update): void
  disabled: () => boolean
}

/** The key and the own `disabled` of the checkbox or radio item the indicators inside read. */
export interface MenuItemIdentity {
  key(): string
  disabled(): boolean
}

/** What a reader outside the parts sees of the root. */
export interface MenuRootContext {
  readonly store: MenuStore
  readonly parent: { type: string | undefined; [key: string]: unknown }
  readonly orientation: 'horizontal' | 'vertical'
  readonly loopFocus: boolean
  readonly virtualFocus: boolean
}

export interface MenuFilterProviderContext {
  readonly options: MenuFilterOptions
}

/** Provided by `Menubar` for the menus it holds, with the tree they share. */
export const MENUBAR = new InjectionToken<
  MenubarContextValue & { readonly tree: FloatingTreeStore }
>('BaseUiMenubar')
export const MENU_ROOT_CONTEXT = new InjectionToken<MenuRootContext>('BaseUiMenuRootContext')
export const MENU_GROUP = new InjectionToken<MenuGroupRegister>('BaseUiMenuGroup')
export const MENU_GROUP_STATE = new InjectionToken<MenuGroupState>('BaseUiMenuGroupState')
/** The key of the nearest group, which the items inside name as their filter group. */
export const MENU_GROUP_KEY = new InjectionToken<string | null>('BaseUiMenuGroupKey')
export const MENU_RADIO_GROUP = new InjectionToken<MenuRadioGroupContext>('BaseUiMenuRadioGroup')
export const MENU_ITEM = new InjectionToken<MenuItemIdentity>('BaseUiMenuItem')
/** Provided by `Menu.SubmenuRoot`: the group its trigger sits in, in the parent's list. */
export const MENU_SUBMENU = new InjectionToken<{ group: string | undefined }>('BaseUiMenuSubmenu')
export const MENU_FILTER_PROVIDER = new InjectionToken<MenuFilterProviderContext | null>(
  'BaseUiMenuFilterProvider',
)
