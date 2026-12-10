'use client'
import * as React from 'react'
import { createVirtualizerHost, createVirtualizerRegistry } from '@hamur/ui-dom'
import type {
  VirtualizerHost,
  VirtualizerHostConfiguration,
  VirtualizerHostState,
  VirtualizerItemChannel,
  VirtualizerRegistry,
} from '@hamur/ui-dom'
import type { VirtualizerItemAria, VirtualizerLayout } from '@hamur/ui-core'
import { useRefWithInit } from '@hamur/ui-utils/useRefWithInit'

/** The host channel: the static host and its reactive state. Internal to the package. */
export const VirtualizerHostContext = React.createContext<VirtualizerHost | null>(null)

export const VirtualizerHostStateContext = React.createContext<VirtualizerHostState | null>(null)

/** The row a host's Item is rendered in, set by the Virtualizer around each template call. */
export const VirtualizerItemContext = React.createContext<VirtualizerItemChannel | null>(null)

const inactive = () => false

/**
 * A host's side of the channel: a registry for its Virtualizer and whether an enabled one is
 * registered.
 */
export function useVirtualizerHost(options: {
  componentName: string
  itemAria: VirtualizerItemAria
  layout?: VirtualizerLayout | undefined
  getItemKey?: ((item: any, index: number) => string | number) | undefined
  unsupported?: ((configuration: VirtualizerHostConfiguration) => string | null) | undefined
}) {
  const registry: VirtualizerRegistry = useRefWithInit(createVirtualizerRegistry).current
  const host = useRefWithInit(() => createVirtualizerHost({ ...options, registry })).current
  const active = React.useSyncExternalStore(registry.subscribe, registry.isActive, inactive)
  return { host, registry, active }
}

export function VirtualizerHostProvider(props: {
  host: VirtualizerHost
  state: VirtualizerHostState
  children: React.ReactNode
}) {
  return (
    <VirtualizerHostContext.Provider value={props.host}>
      <VirtualizerHostStateContext.Provider value={props.state}>
        <VirtualizerItemContext.Provider value={null}>
          {props.children}
        </VirtualizerItemContext.Provider>
      </VirtualizerHostStateContext.Provider>
    </VirtualizerHostContext.Provider>
  )
}

/** Whether an enabled Virtualizer is registered with the nearest host. */
export function useVirtualizerHostActive(): boolean {
  const host = React.useContext(VirtualizerHostContext)
  return React.useSyncExternalStore(
    host?.registry.subscribe ?? noSubscribe,
    host?.registry.isActive ?? inactive,
    inactive,
  )
}

const noSubscribe = () => () => {}

/**
 * The row of a host's Item: its index and the props it spreads, or `null` outside a Virtualizer.
 * An Item rendered next to a registered Virtualizer instead of inside it warns once.
 */
export function useVirtualizerItem(reportStatic = true): VirtualizerItemChannel | null {
  const channel = React.useContext(VirtualizerItemContext)
  const host = React.useContext(VirtualizerHostContext)
  React.useEffect(() => {
    if (!channel && host && reportStatic) {
      host.registry.reportStaticItem()
    }
  }, [channel, host, reportStatic])
  return channel
}
