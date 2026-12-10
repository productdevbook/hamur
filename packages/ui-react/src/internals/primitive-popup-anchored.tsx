'use client'
// The parts only an anchored popup has; a Dialog's parts never import this module.
import * as React from 'react'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { rootId, usePart, useSelect } from './primitive'
import type { UsePartProps } from './primitive'
import { popupParts, Within } from './primitive-popup'
import type { PartsArgs, PopupKit } from './primitive-popup'
import * as Tree from '../utils/popups/tree/FloatingTree'
import { useDirection } from './direction-context/DirectionContext'

const viewportOf = (state: { viewportKey: string; viewportStarting: boolean }) =>
  `${state.viewportStarting ? '+' : ''}${state.viewportKey}`
const nodes = new WeakMap<AnyInstance, { id: string; parentId: string | null }>()

const kit: PopupKit = (tags, component, useInstance, inTree) => {
  function Positioner(props: UsePartProps) {
    const instance = useInstance()
    const tree = Tree.useFloatingTree()
    const parentId = Tree.useFloatingParentNodeId()
    const nodeId = `${rootId(instance)}-node`
    useIsoLayoutEffect(() => {
      if (!inTree) return undefined
      // The runtime gives the first node of this id the positioning context as it binds.
      const node = { id: nodeId, parentId }
      tree?.addNode(node)
      return () => tree?.removeNode(node)
    }, [tree, nodeId, parentId])
    let value = nodes.get(instance)
    if (value?.parentId !== parentId) nodes.set(instance, (value = { id: nodeId, parentId }))
    const children = (
      <Within.Provider value="positioner">{props.children as React.ReactNode}</Within.Provider>
    )
    const own = { ...props, nodeId: inTree ? nodeId : undefined, parentId, children }
    const part = usePart(instance, 'positioner', own, tags.positioner)
    return inTree ? (
      <Tree.FloatingNodeContext.Provider value={value}>{part}</Tree.FloatingNodeContext.Provider>
    ) : (
      part
    )
  }

  function useInPositioner() {
    if (React.useContext(Within) === 'positioner') return
    throw new Error(
      `Base UI: ${component}PositionerContext is missing. ` +
        `${component}Positioner parts must be placed within <${component}.Positioner>.`,
    )
  }

  function Viewport(props: UsePartProps) {
    const instance = useInstance()
    useInPositioner()
    const view = useSelect(instance, viewportOf)
    const starting = view.startsWith('+') ? '' : undefined
    const children = (
      <div data-current="" key={view.replace('+', '')} data-starting-style={starting}>
        {props.children as React.ReactNode}
      </div>
    )
    return usePart(instance, 'viewport', { ...props, children }, tags.viewport)
  }

  return { Positioner, Viewport, useInPositioner, useRtl: () => useDirection() === 'rtl' }
}

/** The parts of an anchored popup primitive (one with a `positioner` tag), made once. */
export const anchoredPopupParts = (...[p, t, c, r]: PartsArgs) => popupParts(p, t, c, r, kit)
