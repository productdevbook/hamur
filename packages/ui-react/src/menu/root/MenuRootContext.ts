'use client'
import * as React from 'react'
import type { MenuRuntime } from '@hamur/ui-dom/menu'
import type { MenuStore } from '../store/MenuStore'
import { MenuInstanceContext } from './MenuRoot'

/** The root as a component composing Menu's parts reads it: the runtime's store. */
export interface MenuRootContext<Payload = unknown> {
  readonly store: MenuStore<Payload>
}

const adapters = new WeakMap<object, MenuRootContext>()

export function useMenuRootContext(optional?: false): MenuRootContext
export function useMenuRootContext(optional: true): MenuRootContext | undefined
export function useMenuRootContext(optional?: boolean) {
  const instance = React.useContext(MenuInstanceContext)
  if (!instance) {
    if (optional) return undefined
    throw new Error(
      'Base UI: MenuRootContext is missing. Menu parts must be placed within <Menu.Root>.',
    )
  }
  let adapter = adapters.get(instance)
  if (!adapter) {
    adapter = {
      get store() {
        return (instance.api as MenuRuntime).store as unknown as MenuStore
      },
    }
    adapters.set(instance, adapter)
  }
  return adapter
}
