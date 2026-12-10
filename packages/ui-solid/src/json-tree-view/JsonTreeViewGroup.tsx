import { createComponent, For, merge, Show, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { getTreeRowInfo } from '@hamur/ui-dom/tree'
import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
import { useTreeInstance } from '../tree/context'
import { TreeGroup } from '../tree/TreeGroup'
import type { TreeGroupProps, TreeGroupState } from '../tree/TreeGroup'
import { useJsonDerived, useJsonTreeViewItemRow, useJsonTreeViewRootContext } from './context'

/**
 * The members of an item's node, each rendered by the Root's children function, shown while it
 * is open. Renders nothing in a `virtualized` tree, whose rows are flat.
 * Renders a `<div>` element.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewGroup(props: JsonTreeViewGroupProps): JSX.Element {
  const { template, virtualized } = useJsonTreeViewRootContext()
  const row = useJsonTreeViewItemRow()
  const instance = useTreeInstance()
  const api = instance.api as unknown as JsonTreeViewApi
  const keepMounted = () => props.keepMounted ?? false
  const hiddenUntilFound = () => props.hiddenUntilFound ?? false
  const members = useJsonDerived(
    instance,
    (state, options) => {
      const shown =
        getTreeRowInfo(state, options, row()).expanded || keepMounted() || hiddenUntilFound()
      const node = api.getNode(row().value)
      return shown && node ? api.getMembers(node) : []
    },
    (state, options) =>
      void [state.revision, state.expanded, options.value, options.query, options.sortKeys],
  )
  return (
    <Show when={!virtualized()}>
      {createComponent(
        TreeGroup,
        merge(props, {
          get children() {
            return <For each={members()}>{(member) => untrack(() => template()(member))}</For>
          },
        }) as never,
      )}
    </Show>
  )
}

export interface JsonTreeViewGroupState extends TreeGroupState {}

export interface JsonTreeViewGroupProps extends Omit<TreeGroupProps, 'children'> {}

export namespace JsonTreeViewGroup {
  export type State = JsonTreeViewGroupState
  export type Props = JsonTreeViewGroupProps
}
