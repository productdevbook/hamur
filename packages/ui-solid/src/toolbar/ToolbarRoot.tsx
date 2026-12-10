import {
  createComponent,
  createRenderEffect,
  createSignal,
  createUniqueId,
  merge,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import type { ToolbarItemMetadata, ToolbarOrientation, ToolbarState } from '@hamur/ui-core'
import { rovingCompositeList, rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import { toolbarPrimitive, toolbarTags } from '@hamur/ui-dom/toolbar'
import type { ToolbarApi } from '@hamur/ui-dom/toolbar'
import type { PartProps } from '../internals/Element'
import { CompositeListContextProvider, CompositeRootContextProvider } from '../internals/composite'
import { useDirection } from '../internals/direction'
import { createParts, usePart, useRootInstance, useSelect } from '../internals/primitive'
import { withProps } from '../internals/withProps'
import type { RootCapability } from '../internals/primitive'
import { ToolbarRootContextProvider, useToolbarGroupContext } from './context'
import type { ToolbarRootContext } from './context'

/** The direction, and the contexts the components inside a Toolbar read. */
const toolbarRoot: RootCapability = (instance, _options, props) => {
  const api = instance.api as ToolbarApi
  const direction = useDirection()
  const write = () => untrack(() => api.setRtl(direction() === 'rtl'))
  write()
  createRenderEffect(direction, write, { defer: true })

  const { roving } = api
  const [index, setIndex] = createSignal(roving.highlightedIndex, { ownedWrite: true })
  if (!isServer) {
    const stop = roving.subscribe(() => setIndex(roving.highlightedIndex))
    onCleanup(stop)
  }
  const base = rovingCompositeRoot(roving, 0)
  const composite = {
    get highlightedIndex() {
      return index()
    },
    onHighlightedIndexChange: base.onHighlightedIndexChange,
    onItemFocus: base.onItemFocus,
    highlightItemOnHover: base.highlightItemOnHover,
    relayKeyboardEvent: base.relayKeyboardEvent,
  }

  const disabled = useSelect(instance, (_, options) => Boolean(options.disabled))
  const orientation = useSelect(instance, (_, options) => options.orientation as ToolbarOrientation)
  const toolbar: ToolbarRootContext = {
    get disabled() {
      return disabled()
    },
    get orientation() {
      return orientation()
    },
  }
  const list = rovingCompositeList(roving)
  return {
    props: merge(props, {
      get children() {
        return (
          <ToolbarRootContextProvider value={toolbar}>
            <CompositeRootContextProvider value={composite}>
              <CompositeListContextProvider value={list}>
                {props.children}
              </CompositeListContextProvider>
            </CompositeRootContextProvider>
          </ToolbarRootContextProvider>
        )
      },
    }),
  }
}

const parts = createParts(toolbarPrimitive, toolbarTags, toolbarRoot)

/** The Toolbar's instance, for its parts. */
export const useToolbarInstance = () => useRootInstance(toolbarPrimitive, 'Toolbar')

/** An item part: its key and its Toolbar.Group's disabled state are the renderer's. */
export function useToolbarItem(slot: string, props: object, tag: string) {
  const instance = useToolbarInstance()
  const group = useToolbarGroupContext()
  const key = createUniqueId()
  const own = withProps(props, {
    key: { value: key, enumerable: true },
    groupDisabled: { get: () => group?.disabled, enumerable: true },
  })
  return usePart(instance, slot, own, tag)
}

/**
 * A container for grouping a set of buttons and controls.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Toolbar](https://base-ui.com/react/components/toolbar)
 */
export function ToolbarRoot(props: ToolbarRootProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}

export type ToolbarRootItemMetadata = ToolbarItemMetadata
export type ToolbarRootOrientation = ToolbarOrientation
export type ToolbarRootState = ToolbarState

export interface ToolbarRootProps
  extends
    PartProps<ToolbarRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The orientation of the toolbar.
   * @default 'horizontal'
   */
  orientation?: ToolbarRootOrientation | undefined
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
}

export namespace ToolbarRoot {
  export type ItemMetadata = ToolbarRootItemMetadata
  export type Orientation = ToolbarRootOrientation
  export type State = ToolbarRootState
  export type Props = ToolbarRootProps
}
