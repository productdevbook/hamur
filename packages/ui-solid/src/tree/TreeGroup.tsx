import { createComponent, createRenderEffect, flush, merge, onSettled, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { styleToString } from '@hamur/ui-core'
import type { CollapsibleTransitionStatus } from '@hamur/ui-core'
import {
  checkTreeGroup,
  getTreeGroupAnimationOverride,
  treeGroupPrimitive,
  treeGroupTags,
} from '@hamur/ui-dom/tree'
import type { TreeApi } from '@hamur/ui-dom/tree'
import type { PartProps } from '../internals/Element'
import { createParts, instanceContext, usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useOptionalTreeItemRow, useTreeInstance } from './context'

const groupParts = createParts(treeGroupPrimitive, treeGroupTags)
// The end of a close is not painted: the measured size is committed with the change.
const RENDERER = {
  flushSync(fn: () => void) {
    fn()
    flush()
  },
}

function GroupPanel(props: TreeGroupProps): JSX.Element {
  const instance = useContext(instanceContext(treeGroupPrimitive))!
  const part = merge(props, {
    // The temporary `animation-name: none` wins over the author's inline styles.
    style(state: TreeGroupState) {
      const own = typeof props.style === 'function' ? props.style(state) : props.style
      if (!getTreeGroupAnimationOverride(instance)) return own
      const text = typeof own === 'object' && own ? styleToString(own) : own
      return text ? `${text};animation-name:none` : 'animation-name:none'
    },
  })
  return usePart(instance, 'panel', part as UsePartProps, 'div')
}

/**
 * The children of an item, shown while it is open.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeGroup(props: TreeGroupProps): JSX.Element {
  const root = useTreeInstance()
  const row = useOptionalTreeItemRow()
  onSettled(() => checkTreeGroup(row !== null))
  if (row) {
    createRenderEffect(
      () => row().key,
      (key) => (root.api as unknown as TreeApi).registerGroup(key),
    )
  }
  return createComponent(groupParts.Root, {
    root,
    get row() {
      return row?.()
    },
    renderer: RENDERER,
    get children() {
      return createComponent(GroupPanel, props)
    },
  } as never)
}

export interface TreeGroupState {
  /**
   * Whether the group's item is open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: CollapsibleTransitionStatus
}

export interface TreeGroupProps
  extends
    PartProps<TreeGroupState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether to keep the element in the DOM while the item is closed.
   * This prop is ignored when `hiddenUntilFound` is used.
   * @default false
   */
  keepMounted?: boolean | undefined
  /**
   * Allows the browser's built-in page search to find and open the group's items.
   * Overrides `keepMounted` and uses `hidden="until-found"`.
   * @default false
   */
  hiddenUntilFound?: boolean | undefined
}

export namespace TreeGroup {
  export type State = TreeGroupState
  export type Props = TreeGroupProps
}
