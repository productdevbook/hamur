'use client'
import * as React from 'react'
import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
import { useSelect } from '../../internals/primitive'
import { TreeGroup } from '../../tree/group/TreeGroup'
import type { TreeGroupProps, TreeGroupState } from '../../tree/group/TreeGroup'
import { useTreeInstance, useTreeItemExpanded, useTreeItemRow } from '../../tree/root/TreeRoot'
import { useJsonTreeViewRootContext } from '../root/JsonTreeViewRootContext'

/**
 * The members of an item's node, each rendered by the Root's children function, shown while it
 * is open. Renders nothing in a `virtualized` tree, whose rows are flat.
 * Renders a `<div>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewGroup(
  componentProps: JsonTreeViewGroup.Props & React.RefAttributes<HTMLDivElement>,
) {
  const { keepMounted = false, hiddenUntilFound = false, ...otherProps } = componentProps
  const { template, virtualized } = useJsonTreeViewRootContext()
  const instance = useTreeInstance()
  const row = useTreeItemRow()
  const expanded = useTreeItemExpanded(row)
  useSelect(instance, selectRevision)
  if (virtualized) {
    return null
  }
  const api = instance.api as unknown as JsonTreeViewApi
  const node = api.getNode(row.value)
  const shown = expanded || keepMounted || hiddenUntilFound
  const members = shown && node ? api.getMembers(node) : []
  return (
    <TreeGroup keepMounted={keepMounted} hiddenUntilFound={hiddenUntilFound} {...otherProps}>
      {members.map((member) => (
        <React.Fragment key={member.id}>{template(member)}</React.Fragment>
      ))}
    </TreeGroup>
  )
}

const selectRevision = (state: { revision: number }) => state.revision

export interface JsonTreeViewGroupState extends TreeGroupState {}

export interface JsonTreeViewGroupProps extends Omit<TreeGroupProps, 'children'> {}

export namespace JsonTreeViewGroup {
  export type State = JsonTreeViewGroupState
  export type Props = JsonTreeViewGroupProps
}
