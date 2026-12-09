import { getContext, setContext, untrack } from 'svelte'
import { createAttachmentKey } from 'svelte/attachments'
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
  VirtualizerItemProps,
  VirtualizerRegistry,
} from '@hamur/ui-dom'
import type { VirtualizerItemAria, VirtualizerLayout } from '@hamur/ui-core'
import { styleToText } from '../internals/render'

/** The collection of a host without items or without an active Virtualizer. */
export const NO_ITEMS: readonly never[] = []

const HostKey = Symbol('VirtualizerHost')
const HostStateKey = Symbol('VirtualizerHostState')
const ItemKey = Symbol('VirtualizerItem')

export interface VirtualizerHostStateRef {
  readonly current: VirtualizerHostState
}

export interface VirtualizerItemRef {
  readonly current: VirtualizerItemChannel
}

/** Whether an enabled Virtualizer is registered with `registry`, as a reactive reading. */
export function useRegistryActive(
  getRegistry: () => Pick<VirtualizerRegistry, 'subscribe' | 'isActive'> | null | undefined,
) {
  let active = $state(false)
  $effect(() => {
    const registry = getRegistry()
    if (!registry) {
      return undefined
    }
    active = untrack(() => registry.isActive())
    return registry.subscribe(() => {
      active = registry.isActive()
    })
  })
  return {
    get value() {
      return active
    },
  }
}

/**
 * A host's side of the channel: a registry for its Virtualizer and whether an enabled one is
 * registered. Call during the host's setup.
 */
export function useVirtualizerHost(options: {
  componentName: string
  itemAria: VirtualizerItemAria
  layout?: VirtualizerLayout | undefined
  getItemKey?: ((item: any, index: number) => string | number) | undefined
  unsupported?: ((configuration: VirtualizerHostConfiguration) => string | null) | undefined
}) {
  const registry = createVirtualizerRegistry()
  const host = createVirtualizerHost({ ...options, registry })
  const active = useRegistryActive(() => registry)
  return {
    host,
    registry,
    get active() {
      return active.value
    },
    /**
     * `withVirtualizerHighlight` resolved when the handler runs: reading the registry while the
     * host's params derive would read the Virtualizer's params, which read the host's state.
     */
    highlight<Args extends [unknown, { index: number }, ...unknown[]]>(
      handler: ((...args: Args) => void) | undefined,
    ): ((...args: Args) => void) | undefined {
      if (!active.value) {
        return handler
      }
      return (...args: Args) => withVirtualizerHighlight(registry, handler)?.(...args)
    },
  }
}

/** Provides the host to the Virtualizer inside it; `getState` is read where it is used. */
export function provideVirtualizerHost(
  host: VirtualizerHost,
  getState: () => VirtualizerHostState,
) {
  setContext(HostKey, host)
  setContext<VirtualizerHostStateRef>(HostStateKey, {
    get current() {
      return getState()
    },
  })
  setContext(ItemKey, null)
}

export const useVirtualizerHostContext = () => getContext<VirtualizerHost | null>(HostKey) ?? null

export const useVirtualizerHostState = () =>
  getContext<VirtualizerHostStateRef | null>(HostStateKey) ?? null

/** Whether an enabled Virtualizer is registered with the nearest host. */
export function useVirtualizerHostActive() {
  const host = useVirtualizerHostContext()
  return useRegistryActive(() => host?.registry)
}

/** Sets the row of the template rendered inside, read by a host's Item. */
export const setVirtualizerItem = (getChannel: () => VirtualizerItemChannel) =>
  setContext<VirtualizerItemRef>(ItemKey, {
    get current() {
      return getChannel()
    },
  })

/**
 * The row of a host's Item: its index and the props it spreads, or `null` outside a Virtualizer.
 * An Item rendered next to a registered Virtualizer instead of inside it warns once.
 */
export function useVirtualizerItem(reportStatic: () => boolean = () => true) {
  const row = getContext<VirtualizerItemRef | null | undefined>(ItemKey) ?? null
  const host = useVirtualizerHostContext()
  if (!row && host) {
    $effect(() => {
      if (reportStatic()) {
        host.registry.reportStaticItem()
      }
    })
  }
  return row
}

type Attachment = (element: Element) => () => void

const attachments = new WeakMap<(element: Element | null) => void, Attachment>()

/** A ref callback as an attachment, the same attachment for the same callback. */
export function refAttachment(ref: (element: Element | null) => void): Attachment {
  let attachment = attachments.get(ref)
  if (!attachment) {
    attachment = (element) => {
      ref(element)
      return () => ref(null)
    }
    attachments.set(ref, attachment)
  }
  return attachment
}

const svelteProps = new WeakMap<object, Record<string | symbol, unknown>>()
const refKey = createAttachmentKey()

/**
 * Props for a Svelte element: `style` as text and a measuring `ref` as an attachment, so
 * `<tr {...props}>` works. `columnStart` and `columnEnd` stay readable and are not spread.
 */
export function toSvelteItemProps<Props extends object>(
  props: Props,
): Record<string | symbol, any> {
  let out = svelteProps.get(props)
  if (out) {
    return out
  }
  out = {}
  for (const key of Object.keys(props)) {
    const value = (props as Record<string, unknown>)[key]
    if (key === 'ref') {
      if (typeof value === 'function') {
        out[refKey] = refAttachment(value as (element: Element | null) => void)
      }
    } else if (key === 'style') {
      const text = styleToText(value)
      if (text) {
        out.style = text
      }
    } else {
      out[key] = value
    }
  }
  const item = props as Partial<VirtualizerItemProps>
  if (item.columnStart !== undefined) {
    Object.defineProperty(out, 'columnStart', { value: item.columnStart, enumerable: false })
    Object.defineProperty(out, 'columnEnd', { value: item.columnEnd, enumerable: false })
  }
  svelteProps.set(props, out)
  return out
}
