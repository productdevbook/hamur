import {
  createComponent,
  createRenderEffect,
  createSignal,
  merge,
  onCleanup,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
import { isServer } from '@solidjs/web'
import { menubarPrimitive, menubarTags } from '@hamur/ui-dom/menubar'
import type {
  MenubarApi,
  MenubarContextValue,
  MenubarOrientation,
  MenubarState,
} from '@hamur/ui-dom/menubar'
import { rovingCompositeList, rovingCompositeRoot } from '@hamur/ui-dom/roving-focus'
import type { PartProps } from '../internals/Element'
import { CompositeListContextProvider, CompositeRootContextProvider } from '../internals/composite'
import { useDirection } from '../internals/direction'
import { useBaseUiId } from '../internals/ids'
import { FloatingNodeContext, FloatingTreeContext } from '../internals/popups/tree'
import { createParts, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import { MenubarContext } from '../menu/context'
import { MenuInstanceContext } from '../menu/MenuRoot'

export type { MenubarContextValue, MenubarState }

export interface MenubarProps extends PartProps<MenubarState> {
  /**
   * Whether the menubar is modal.
   * @default true
   */
  modal?: boolean | undefined
  /**
   * Whether the whole menubar is disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The orientation of the menubar.
   * @default 'horizontal'
   */
  orientation?: MenubarOrientation | undefined
  /**
   * Whether to loop keyboard focus back to the first item when the end of the list is reached
   * while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
  id?: string | undefined
  [attribute: string]: any
}

/** The direction and the root id, and the contexts the menus and their triggers read. */
const menubarRoot: RootCapability = (instance, _options, props) => {
  const api = instance.api as MenubarApi
  const direction = useDirection()
  const id = useBaseUiId(() => props.id as string | undefined)
  const write = () =>
    untrack(() => {
      api.setRtl(direction() === 'rtl')
      api.setRootId(id())
    })
  write()
  createRenderEffect(() => [direction(), id()] as const, write, { defer: true })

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

  const modal = useSelect(instance, (_, options) => Boolean(options.modal))
  const disabled = useSelect(instance, (_, options) => Boolean(options.disabled))
  const orientation = useSelect(instance, (_, options) => options.orientation as MenubarOrientation)
  const hasSubmenuOpen = useSelect(instance, (state) => Boolean(state.hasSubmenuOpen))
  const [contentElement, setContentElement] = createSignal<HTMLElement | null>(null, {
    ownedWrite: true,
  })
  const context: MenubarContextValue = {
    get modal() {
      return modal()
    },
    get disabled() {
      return disabled()
    },
    get orientation() {
      return orientation()
    },
    get hasSubmenuOpen() {
      return hasSubmenuOpen()
    },
    setHasSubmenuOpen: (open) => api.context.setHasSubmenuOpen(open),
    get contentElement() {
      return contentElement()
    },
    setContentElement(element) {
      setContentElement(() => element)
      api.context.setContentElement(element)
    },
    allowMouseUpTriggerRef: api.context.allowMouseUpTriggerRef,
    get rootId() {
      return id()
    },
  }
  const list = rovingCompositeList(roving)
  return {
    props: merge(props, {
      get ref() {
        return [
          (element: HTMLElement) => setContentElement(() => element),
          ...(Array.isArray(props.ref) ? props.ref : [props.ref]),
        ]
      },
      get children() {
        return (
          <MenubarContext value={context}>
            <MenuInstanceContext value={null}>
              <FloatingTreeContext value={api.tree}>
                <FloatingNodeContext value={{ id: api.nodeId }}>
                  <CompositeRootContextProvider value={composite}>
                    <CompositeListContextProvider value={list}>
                      {props.children}
                    </CompositeListContextProvider>
                  </CompositeRootContextProvider>
                </FloatingNodeContext>
              </FloatingTreeContext>
            </MenuInstanceContext>
          </MenubarContext>
        )
      },
    }),
  }
}

const parts = createParts(menubarPrimitive, menubarTags, menubarRoot)

/**
 * The container for menus.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menubar](https://base-ui.com/react/components/menubar)
 */
export function Menubar(props: MenubarProps): JSX.Element {
  return createComponent(parts.Root, props as never)
}
