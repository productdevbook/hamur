import { createContext, createSignal, onCleanup, onSettled, useContext } from 'solid-js'
import type { Accessor } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { createVirtualizerHost, createVirtualizerRegistry } from '@hamur/ui-dom'
import type {
  VirtualizerHost,
  VirtualizerHostConfiguration,
  VirtualizerHostState,
  VirtualizerItemProps,
  VirtualizerRegistry,
} from '@hamur/ui-dom'
import type { VirtualizerItemAria, VirtualizerLayout } from '@hamur/ui-core'

export const VirtualizerHostContext = createContext<VirtualizerHost | null>(null)

export const VirtualizerHostStateContext = createContext<Accessor<VirtualizerHostState> | null>(
  null,
)

export interface VirtualizerItemView {
  readonly index: number
  readonly props: VirtualizerItemProps
  readonly elementProps: Record<string, unknown>
}

export const VirtualizerItemContext = createContext<VirtualizerItemView | null>(null)

export function createRegistryActive(registry: {
  subscribe(listener: () => void): () => void
  isActive(): boolean
}): Accessor<boolean> {
  const [active, setActive] = createSignal(registry.isActive(), { ownedWrite: true })
  onCleanup(registry.subscribe(() => setActive(registry.isActive())))
  return active
}

export interface VirtualizerHostHandle {
  host: VirtualizerHost
  registry: VirtualizerRegistry
  active: Accessor<boolean>
}

export function useVirtualizerHost(options: {
  componentName: string
  itemAria: VirtualizerItemAria
  layout?: VirtualizerLayout | undefined
  getItemKey?: ((item: any, index: number) => string | number) | undefined
  unsupported?: ((configuration: VirtualizerHostConfiguration) => string | null) | undefined
}): VirtualizerHostHandle {
  const registry = createVirtualizerRegistry()
  const host = createVirtualizerHost({ ...options, registry })
  return { host, registry, active: createRegistryActive(registry) }
}

export function VirtualizerHostProvider(props: {
  host: VirtualizerHost
  state: Accessor<VirtualizerHostState>
  children: JSX.Element
}) {
  return (
    <VirtualizerHostContext value={props.host}>
      <VirtualizerHostStateContext value={props.state}>
        <VirtualizerItemContext value={null}>{props.children}</VirtualizerItemContext>
      </VirtualizerHostStateContext>
    </VirtualizerHostContext>
  )
}

const inactive: Accessor<boolean> = () => false

export function useVirtualizerHostActive(): Accessor<boolean> {
  const host = useContext(VirtualizerHostContext)
  return host ? createRegistryActive(host.registry) : inactive
}

export function useVirtualizerItem(reportStatic = true): VirtualizerItemView | null {
  const view = useContext(VirtualizerItemContext)
  const host = useContext(VirtualizerHostContext)
  if (!view && host && reportStatic) {
    onSettled(() => host.registry.reportStaticItem())
  }
  return view
}
