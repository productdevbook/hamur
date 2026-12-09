import { setContext } from 'svelte'
import type { MenuRuntime } from '@hamur/ui-dom/menu'
import { requireRoot } from '../internals/options.svelte'

export type MenuGroupRegister = (
  next: string | undefined | ((id: string | undefined) => string | undefined),
) => void

export interface MenuRadioGroupContext {
  readonly key?: string | undefined
  readonly value?: unknown
  readonly disabled: boolean
  setValue(value: unknown, details: unknown): void
}

export const MenubarContextKey = Symbol('MenubarContext')
export const filterKey = Symbol('MenuFilter')
export const groupKey = Symbol('MenuGroupKey')
export const labelKey = Symbol('MenuGroupLabel')
export const radioGroupKey = Symbol('MenuRadioGroup')
export const submenuKey = Symbol('MenuSubmenu')
export const checkboxItemKey = Symbol('MenuCheckboxItem')
export const radioItemKey = Symbol('MenuRadioItem')

/** What the neutral shims of upstream's context providers set: a group's label register, a radio group. */
export const provideMenuGroupContext = (register: MenuGroupRegister) =>
  setContext(labelKey, register)
export const provideMenuRadioGroupContext = (context: MenuRadioGroupContext) =>
  setContext(radioGroupKey, context)

/** The root's runtime store, which the tests of upstream's `useMenuRootContext` read. */
export function useMenuRootContext() {
  const instance = requireRoot('menu')
  return {
    get store() {
      return (instance.api as MenuRuntime).store
    },
  }
}

/** A menu outside a Menubar's parent menu: the Menubar and the contexts below start over. */
export const resetMenuInstance = () => setContext('base-ui:menu', undefined)
