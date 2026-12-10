import { DestroyRef, InjectionToken, afterNextRender, inject, signal } from '@angular/core'
import type { Provider, Signal } from '@angular/core'
import {
  createVirtualizerHost,
  createVirtualizerRegistry,
  withVirtualizerHighlight,
} from '@hamur/ui-dom'
import type {
  VirtualizerHost,
  VirtualizerHostConfiguration,
  VirtualizerHostState,
  VirtualizerItemChannel,
  VirtualizerRegistry,
} from '@hamur/ui-dom'
import type { VirtualizerItemAria, VirtualizerLayout } from '@hamur/ui-core'
import { SSR_STATE } from './ssr'

export interface VirtualizerHostChannel {
  host: VirtualizerHost
  state: Signal<VirtualizerHostState>
}

export const VIRTUALIZER_HOST = new InjectionToken<VirtualizerHostChannel | null>(
  'BaseUiVirtualizerHost',
)

export const VIRTUALIZER_ITEM = new InjectionToken<Signal<VirtualizerItemChannel> | null>(
  'BaseUiVirtualizerItem',
)

export interface VirtualizerHostOptions {
  componentName: string
  itemAria: VirtualizerItemAria
  layout?: VirtualizerLayout | undefined
  getItemKey?: ((item: any, index: number) => string | number) | undefined
  unsupported?: ((configuration: VirtualizerHostConfiguration) => string | null) | undefined
}

export interface VirtualizerHostHandle {
  host: VirtualizerHost
  registry: VirtualizerRegistry
  active: Signal<boolean>
}

export function injectVirtualizerHost(options: VirtualizerHostOptions): VirtualizerHostHandle {
  const registry = createVirtualizerRegistry()
  const host = createVirtualizerHost({ ...options, registry })
  const active = signal(false)
  const unsubscribe = registry.subscribe(() => active.set(registry.isActive()))
  inject(DestroyRef).onDestroy(unsubscribe)
  return { host, registry, active: active.asReadonly() }
}

export function provideVirtualizerHost(factory: () => VirtualizerHostChannel): Provider[] {
  return [
    { provide: VIRTUALIZER_HOST, useFactory: factory },
    { provide: VIRTUALIZER_ITEM, useValue: null },
  ]
}

export function injectVirtualizerHostActive(): Signal<boolean> {
  const channel = inject(VIRTUALIZER_HOST, { optional: true })
  const active = signal(channel?.host.registry.isActive() ?? false)
  if (channel) {
    const { registry } = channel.host
    const unsubscribe = registry.subscribe(() => active.set(registry.isActive()))
    inject(DestroyRef).onDestroy(unsubscribe)
  }
  return active.asReadonly()
}

export function injectVirtualizerItem(
  reportStatic: boolean | (() => boolean) = true,
): Signal<VirtualizerItemChannel> | null {
  const channel = inject(VIRTUALIZER_ITEM, { optional: true }) ?? null
  const host = inject(VIRTUALIZER_HOST, { optional: true })
  if (!channel && host && !inject(SSR_STATE).server) {
    afterNextRender(() => {
      const report = typeof reportStatic === 'function' ? reportStatic() : reportStatic
      if (report) {
        host.host.registry.reportStaticItem()
      }
    })
  }
  return channel
}

export function lazyVirtualizerHighlight<Args extends [unknown, { index: number }, ...unknown[]]>(
  registry: VirtualizerRegistry,
  handler: (...args: Args) => void,
): (...args: Args) => void {
  return (...args: Args) => withVirtualizerHighlight(registry, handler)!(...args)
}
