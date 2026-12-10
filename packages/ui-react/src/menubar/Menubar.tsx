'use client'
import * as React from 'react'
import { menubarPrimitive, menubarTags } from '@hamur/ui-dom/menubar'
import type { MenubarApi } from '@hamur/ui-dom/menubar'
import {
  rovingCompositeList,
  rovingCompositeRoot,
  rovingSubscribe,
} from '@hamur/ui-dom/roving-focus'
import { createParts, holdWrites, rootId, useSelect } from '../internals/primitive'
import type { RootCapability } from '../internals/primitive'
import type { MenuRoot } from '../menu/root/MenuRoot'
import type { BaseUIComponentProps } from '../internals/types'
import { useDirection } from '../internals/direction-context/DirectionContext'
import { CompositeRootContext } from '../internals/composite/root/CompositeRootContext'
import { CompositeListContext } from '../internals/composite/list/CompositeListContext'
import { FloatingNode, FloatingTree } from '../utils/popups/tree/FloatingTree'
import { MenubarContext } from './MenubarContext'

const selectOpen = (state: { hasSubmenuOpen: boolean }) => state.hasSubmenuOpen

/** The direction and the root's id, and the contexts the menus and their triggers read. */
const menubarRoot: RootCapability = (instance, _options, props) => {
  const api = instance.api as MenubarApi
  const rtl = useDirection() === 'rtl'
  const id = (props.id as string | undefined) ?? `base-ui-${rootId(instance)}`
  holdWrites(instance, () => (api.setRtl(rtl), api.setRootId(id)))
  const { roving } = api
  const read = () => roving.highlightedIndex
  const index = React.useSyncExternalStore(rovingSubscribe(roving), read, read)
  const hasSubmenuOpen = useSelect(instance, selectOpen)
  const { modal, disabled, orientation } = instance.options as MenubarProps
  const context = React.useMemo(
    () => api.snapshot(),
    [api, modal, disabled, orientation, hasSubmenuOpen, id],
  )
  const children = (
    <MenubarContext.Provider value={context}>
      <FloatingTree externalTree={api.tree as never}>
        <FloatingNode id={api.nodeId}>
          <CompositeRootContext.Provider value={rovingCompositeRoot(roving, index)}>
            <CompositeListContext.Provider value={rovingCompositeList(roving)}>
              {props.children as React.ReactNode}
            </CompositeListContext.Provider>
          </CompositeRootContext.Provider>
        </FloatingNode>
      </FloatingTree>
    </MenubarContext.Provider>
  )
  return { props: { ...props, children } }
}

const menubarParts = createParts(menubarPrimitive, menubarTags, menubarRoot)

/**
 * The container for menus.
 *
 * Documentation: [Base UI Menubar](https://base-ui.com/react/components/menubar)
 */
export const Menubar = menubarParts.Root as unknown as (
  props: Menubar.Props & React.RefAttributes<HTMLDivElement>,
) => React.JSX.Element

export interface MenubarState {
  /**
   * The orientation of the menubar.
   */
  orientation: MenuRoot.Orientation
  /**
   * Whether the menubar is modal.
   */
  modal: boolean
  /**
   * Whether any submenu within the menubar is open.
   */
  hasSubmenuOpen: boolean
}

export interface MenubarProps extends BaseUIComponentProps<'div', MenubarState> {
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
  orientation?: MenuRoot.Orientation | undefined
  /**
   * Whether to loop keyboard focus back to the first item
   * when the end of the list is reached while using the arrow keys.
   * @default true
   */
  loopFocus?: boolean | undefined
}

export namespace Menubar {
  export type State = MenubarState
  export type Props = MenubarProps
}
