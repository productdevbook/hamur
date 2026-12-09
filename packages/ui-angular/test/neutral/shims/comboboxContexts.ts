/**
 * The hooks of the Combobox context modules that upstream's tests call from their own function
 * components. They read the contexts the parts provide from the injector of the component that
 * renders.
 */
import { computed } from '@angular/core'
import { useMemo } from 'react'
import {
  COMBOBOX_GROUP,
  COMBOBOX_ITEM,
  COMBOBOX_PORTAL,
  COMBOBOX_POSITIONER,
  COMBOBOX_ROOT,
} from '../../../src/combobox/context'
import { currentHostInjector } from '../adapter'
import { useSignalValue } from '../signalHook'

function read<T>(token: any, message: string, optional = false): T | undefined {
  const value = currentHostInjector().get(token, null) as T | null
  if (value === null && !optional) {
    throw new Error(message)
  }
  return value ?? undefined
}

export function useComboboxRootContext() {
  const injector = currentHostInjector()
  const store = read<any>(
    COMBOBOX_ROOT,
    'Base UI: ComboboxRootContext is missing. Combobox parts must be placed within <Combobox.Root>.',
  )!.store
  // Upstream's store has a `useState` hook; here it reads a selector as a signal and renders the
  // component again when it changes.
  const useState = (key: string, ...args: unknown[]) => {
    const selected = useMemo(() => computed(() => store.read(key, ...args)), [store, key, ...args])
    return useSignalValue(selected, injector)
  }
  return useMemo(
    () =>
      new Proxy(store, {
        get: (target, property) =>
          property === 'useState' ? useState : Reflect.get(target, property),
      }),
    [store],
  )
}

export function useComboboxDerivedItemsContext() {
  const context = read<any>(
    COMBOBOX_ROOT,
    'Base UI: ComboboxItemsContext is missing. Combobox parts must be placed within <Combobox.Root>.',
  )!
  return {
    hasItems: context.hasItems(),
    filteredItems: context.filteredItems(),
    flatFilteredValues: context.flatFilteredValues(),
  }
}

export function useComboboxPositionerContext(optional?: boolean) {
  return read<any>(
    COMBOBOX_POSITIONER,
    'Base UI: <Combobox.Popup> and <Combobox.Arrow> must be used within the <Combobox.Positioner> component',
    optional,
  )
}

export function useComboboxPortalContext() {
  return read<any>(COMBOBOX_PORTAL, 'Base UI: <Combobox.Portal> is missing.')!.keepMounted
}

export function useComboboxItemContext() {
  return read<any>(
    COMBOBOX_ITEM,
    'Base UI: ComboboxItemContext is missing. ComboboxItem parts must be placed within <Combobox.Item>.',
  )
}

export function useComboboxGroupContext() {
  return read<any>(
    COMBOBOX_GROUP,
    'Base UI: ComboboxGroupContext is missing. ComboboxGroup parts must be placed within <Combobox.Group>.',
  )
}
