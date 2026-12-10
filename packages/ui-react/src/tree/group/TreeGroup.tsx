'use client'
import * as React from 'react'
import * as ReactDOM from 'react-dom'
import {
  checkTreeGroup,
  getTreeGroupAnimationOverride,
  treeGroupPrimitive,
  treeGroupTags,
} from '@hamur/ui-dom/tree'
import type { TreeApi } from '@hamur/ui-dom/tree'
import { useIsoLayoutEffect } from '@hamur/ui-utils/useIsoLayoutEffect'
import { createParts, instanceContext, usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import type { TransitionStatus } from '../../internals/useTransitionStatus'
import { resolveStyle } from '../../utils/resolveStyle'
import { TreeItemRowContext, useTreeInstance } from '../root/TreeRoot'

const groupParts = createParts(treeGroupPrimitive, treeGroupTags)
const GroupRoot = groupParts.Root as unknown as React.FC<Record<string, unknown>>
const GroupContext = instanceContext(treeGroupPrimitive)
const RENDERER = { flushSync: ReactDOM.flushSync }

function GroupPanel(componentProps: TreeGroup.Props) {
  const instance = React.useContext(GroupContext)!
  const { style } = componentProps
  const props: UsePartProps = {
    ...(componentProps as UsePartProps),
    // The temporary `animation-name: none` wins over the author's inline styles.
    style: (state: TreeGroupState) => {
      const override = getTreeGroupAnimationOverride(instance)
      const own = resolveStyle(style, state)
      return override ? { ...own, ...override } : own
    },
  }
  return usePart(instance, 'panel', props, 'div')
}

/**
 * The children of an item, shown while it is open.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Tree](https://base-ui.com/react/components/tree)
 */
export function TreeGroup(props: TreeGroup.Props & React.RefAttributes<HTMLDivElement>) {
  const root = useTreeInstance()
  const row = React.useContext(TreeItemRowContext)
  const key = row?.key
  React.useEffect(() => {
    checkTreeGroup(row !== undefined)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  useIsoLayoutEffect(() => {
    if (key === undefined) {
      return undefined
    }
    return (root.api as unknown as TreeApi).registerGroup(key)
  }, [root, key])
  return (
    <GroupRoot root={root} row={row} renderer={RENDERER}>
      <GroupPanel {...props} />
    </GroupRoot>
  )
}

export interface TreeGroupState {
  /**
   * Whether the group's item is open.
   */
  open: boolean
  /**
   * The transition status of the component.
   */
  transitionStatus: TransitionStatus
}

export interface TreeGroupProps extends BaseUIComponentProps<'div', TreeGroupState> {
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
