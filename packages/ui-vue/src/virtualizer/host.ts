import { inject, onBeforeUnmount, onMounted, provide, shallowRef } from 'vue'
import type { InjectionKey, Ref } from 'vue'
import {
  createVirtualizerHost,
  createVirtualizerRegistry,
  createVirtualizerRegistryGroup,
} from '@hamur/ui-dom'
import type {
  VirtualizerHost,
  VirtualizerHostConfiguration,
  VirtualizerHostState,
  VirtualizerItemChannel,
  VirtualizerRegistry,
  VirtualizerRegistryGroup,
} from '@hamur/ui-dom'
import type { VirtualizerItemAria, VirtualizerLayout } from '@hamur/ui-core'

export interface VirtualizerHostContext {
  host: VirtualizerHost
  readonly state: VirtualizerHostState
}

export const VirtualizerHostKey: InjectionKey<VirtualizerHostContext | null> =
  Symbol('VirtualizerHost')

export const VirtualizerItemKey: InjectionKey<{
  readonly channel: VirtualizerItemChannel | null
} | null> = Symbol('VirtualizerItem')

type MeasureRef = (element: Element | null) => void

export type ElementRef = (value: any) => void

const measureWrappers = new WeakMap<MeasureRef, ElementRef>()

function toElement(value: any): Element | null {
  return value?.$el ?? value ?? null
}

export function onElementChange(ref: MeasureRef): ElementRef {
  let wrapped = measureWrappers.get(ref)
  if (!wrapped) {
    let last: Element | null = null
    wrapped = (value) => {
      const element = toElement(value)
      if (element !== last) {
        last = element
        ref(element)
      }
    }
    measureWrappers.set(ref, wrapped)
  }
  return wrapped
}

function subscribeActive(subscribe: (listener: () => void) => () => void, read: () => boolean) {
  const active = shallowRef(false)
  let unsubscribe: (() => void) | undefined
  onMounted(() => {
    unsubscribe = subscribe(() => {
      active.value = read()
    })
    active.value = read()
  })
  onBeforeUnmount(() => unsubscribe?.())
  return active
}

export function useVirtualizerHost(options: {
  componentName: string
  itemAria: VirtualizerItemAria
  layout?: VirtualizerLayout | undefined
  getItemKey?: ((item: any, index: number) => string | number) | undefined
  unsupported?: ((configuration: VirtualizerHostConfiguration) => string | null) | undefined
}): { host: VirtualizerHost; registry: VirtualizerRegistry; active: Ref<boolean> } {
  const registry = createVirtualizerRegistry()
  const host = createVirtualizerHost({ ...options, registry })
  const active = subscribeActive(registry.subscribe, registry.isActive)
  return { host, registry, active }
}

export function useVirtualizerRegistryGroup(): {
  group: VirtualizerRegistryGroup
  active: Ref<boolean>
} {
  const group = createVirtualizerRegistryGroup()
  return { group, active: subscribeActive(group.subscribe, group.isActive) }
}

export function provideVirtualizerHost(
  host: VirtualizerHost,
  getState: () => VirtualizerHostState,
) {
  provide(VirtualizerHostKey, {
    host,
    get state() {
      return getState()
    },
  })
  provide(VirtualizerItemKey, null)
}

export function useVirtualizerHostActive(): Ref<boolean> {
  const context = inject(VirtualizerHostKey, null)
  if (!context) {
    return shallowRef(false)
  }
  const { registry } = context.host
  return subscribeActive(registry.subscribe, registry.isActive)
}

export function useVirtualizerItem(reportStatic: () => boolean = () => true): {
  readonly channel: VirtualizerItemChannel | null
} {
  const item = inject(VirtualizerItemKey, null)
  const context = inject(VirtualizerHostKey, null)
  onMounted(() => {
    if (!item && context && reportStatic()) {
      context.host.registry.reportStaticItem()
    }
  })
  return item ?? { channel: null }
}
