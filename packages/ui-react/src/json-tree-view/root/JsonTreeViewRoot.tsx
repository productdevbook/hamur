'use client'
import * as React from 'react'
import type {
  JsonTreeViewCopyDetails,
  JsonTreeViewLabelsInput,
  JsonTreeViewNode,
  JsonTreeViewQueryTarget,
  JsonTreeViewSortKeys,
  TreeLabels,
  TreeOrientation,
  TreeRow,
} from '@hamur/ui-core'
import type { AnyInstance } from '@hamur/ui-core/primitive/index'
import { TreeNameCheck, checkJsonTreeViewParts } from '@hamur/ui-dom'
import { jsonTreeViewPrimitive } from '@hamur/ui-dom/json-tree-view'
import type { JsonTreeViewApi, JsonTreeViewView } from '@hamur/ui-dom/json-tree-view'
import { treePrimitive } from '@hamur/ui-dom/tree'
import { useRefWithInit } from '@hamur/ui-utils/useRefWithInit'
import type { BaseUIComponentProps } from '../../internals/types'
import { useBaseUiId } from '../../internals/useBaseUiId'
import { instanceContext, usePart, usePrimitive, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useDirection } from '../../internals/direction-context/DirectionContext'
import { treeHostOf, useTreeRows } from '../../tree/root/TreeRoot'
import type {
  TreeRootExpandedChangeEventDetails,
  TreeRootHighlightEventDetails,
} from '../../tree/root/TreeRoot'
import { VirtualizerHostProvider } from '../../virtualizer/VirtualizerHostContext'
import { Virtualizer } from '../../virtualizer/Virtualizer'
import { TreeEmpty } from '../../tree/empty/TreeEmpty'
import { JsonTreeViewRootContext } from './JsonTreeViewRootContext'

/**
 * A read-only tree of one value that came from JSON: objects and arrays open and close,
 * primitives show their type, and the focused value is copied with Ctrl/Cmd+C.
 * Renders a `<div>` element, followed by the status region and the type descriptions.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewRoot(
  componentProps: JsonTreeViewRoot.Props & React.RefAttributes<HTMLDivElement>,
) {
  const {
    value,
    children,
    expanded,
    defaultExpanded,
    onExpandedChange,
    defaultExpandedDepth = 1,
    sortKeys = false,
    rangeThreshold = 100,
    query = '',
    queryTarget = 'all',
    onMatchCountChange,
    copyable = true,
    getCopyText,
    onItemCopy,
    onHighlightChange,
    onItemHighlighted,
    virtualized = false,
    loopFocus = false,
    labels,
    id: idProp,
    ...elementProps
  } = componentProps

  const instance = usePrimitive(jsonTreeViewPrimitive, {
    value,
    expanded,
    defaultExpanded,
    onExpandedChange,
    defaultExpandedDepth,
    sortKeys,
    rangeThreshold,
    query,
    queryTarget,
    onMatchCountChange,
    copyable,
    getCopyText,
    onItemCopy,
    onHighlightChange,
    onItemHighlighted,
    virtualized,
    loopFocus,
    labels,
    direction: useDirection(),
    baseId: useBaseUiId(idProp),
  } as never) as unknown as AnyInstance
  const api = instance.api as unknown as JsonTreeViewApi
  useSelect(instance, selectRevision)
  useSelect(instance, selectExpanded)
  const hostActive = useSelect(instance, selectHostActive)
  const isVirtualized = virtualized || hostActive

  React.useEffect(() => {
    checkJsonTreeViewParts({ part: 'Root', value: children })
  }, [children])

  const accessibleName =
    (elementProps as Record<string, unknown>)['aria-labelledby'] ??
    (elementProps as Record<string, unknown>)['aria-label']
  const nameCheck = useRefWithInit(() => new TreeNameCheck()).current
  React.useEffect(() => {
    nameCheck.check(accessibleName)
  }, [nameCheck, accessibleName])
  React.useEffect(() => () => nameCheck.dispose(), [nameCheck])

  const template = typeof children === 'function' ? children : renderNothing
  const templateContext = React.useMemo(
    () => ({ template, virtualized: isVirtualized }),
    [template, isVirtualized],
  )
  const rows = useTreeRows(instance, api.json.getTreeParams().items)
  const renderRow = React.useCallback(
    (row: TreeRow) => {
      const node = api.getNode(row.value)
      return node ? template(node) : null
    },
    [api, template],
  )
  const virtualizerState = React.useMemo(
    () => ({ collection: rows, groups: null, activeItem: null, columns: null }),
    [rows],
  )

  const element = usePart(
    instance,
    'root',
    {
      ...elementProps,
      children: (
        <VirtualizerHostProvider
          host={treeHostOf(instance, 'JsonTreeView')}
          state={virtualizerState}
        >
          {isVirtualized ? (
            <Virtualizer scrollElement={null}>{renderRow}</Virtualizer>
          ) : (
            api
              .getRoots()
              .map((node) => <React.Fragment key={node.id}>{template(node)}</React.Fragment>)
          )}
          <TreeEmpty>{api.getLabels().noMatches}</TreeEmpty>
        </VirtualizerHostProvider>
      ),
    } as UsePartProps,
    'div',
  )

  return (
    <TreeInstanceContext.Provider value={instance}>
      <JsonTreeViewRootContext.Provider value={templateContext}>
        {element}
      </JsonTreeViewRootContext.Provider>
      {usePart(instance, 'status', {} as UsePartProps, 'div')}
      {usePart(
        instance,
        'descriptions',
        {
          children: api.getDescriptions().map((description) => (
            <span key={description.type} id={description.id}>
              {description.text}
            </span>
          )),
        } as UsePartProps,
        'div',
      )}
    </TreeInstanceContext.Provider>
  )
}
const TreeInstanceContext = instanceContext(treePrimitive)
const selectRevision = (state: JsonTreeViewView) => state.revision
const selectExpanded = (state: JsonTreeViewView) => state.expanded
const selectHostActive = (state: JsonTreeViewView) => state.hostActive

function renderNothing() {
  return null
}

export interface JsonTreeViewRootState {
  /**
   * Whether the component should ignore user interaction (never in a JSON tree view).
   */
  disabled: boolean
  /**
   * Whether the value cannot change (always true in effect; reported `false` as Tree does).
   */
  readOnly: boolean
  /**
   * Whether a value is required (never).
   */
  required: boolean
  /**
   * Whether multiple items can be selected (never).
   */
  multiple: boolean
  /**
   * Whether checking an item checks its descendants (never).
   */
  cascade: boolean
  /**
   * The orientation of the tree.
   */
  orientation: TreeOrientation
  /**
   * Whether a query matches nothing.
   */
  empty: boolean
  /**
   * Whether a keyboard move is pending (never).
   */
  moving: boolean
  /**
   * Whether `query` is not empty.
   */
  filtering: boolean
}

export type JsonTreeViewRootLabels = JsonTreeViewLabelsInput & Partial<TreeLabels>

export type JsonTreeViewExpandedChangeEventDetails = TreeRootExpandedChangeEventDetails

export interface JsonTreeViewRootProps extends Omit<
  BaseUIComponentProps<'div', JsonTreeViewRootState>,
  'children' | 'defaultValue'
> {
  /**
   * The value shown. It is never changed by the component.
   */
  value: unknown
  /**
   * The row of a node: called for each top-level node, by each Group for its members, and by
   * the Virtualizer for each visible row when `virtualized`.
   */
  children: (node: JsonTreeViewNode) => React.ReactNode
  /**
   * The ids (JSON Pointers) of the open containers. Use when controlled.
   */
  expanded?: readonly string[] | undefined
  /**
   * The ids of the containers open when the tree is initially rendered. Without it and
   * `expanded`, `defaultExpandedDepth` decides.
   */
  defaultExpanded?: readonly string[] | undefined
  /**
   * Event handler called when containers open or close.
   */
  onExpandedChange?:
    | ((expanded: string[], eventDetails: JsonTreeViewExpandedChangeEventDetails) => void)
    | undefined
  /**
   * Without `expanded` and `defaultExpanded`, the containers up to this level start open
   * (ranges never do).
   * @default 1
   */
  defaultExpandedDepth?: number | undefined
  /**
   * Whether object keys are sorted (`true`: numeric-aware in the locale), or how. Arrays are
   * never sorted.
   * @default false
   */
  sortKeys?: JsonTreeViewSortKeys | undefined
  /**
   * An array of more members shows ranges of them. `Infinity` turns ranges off.
   * @default 100
   */
  rangeThreshold?: number | undefined
  /**
   * The search: matching items show with their ancestors, which open for the search only.
   */
  query?: string | undefined
  /**
   * What the query matches: keys, primitive values, or both.
   * @default 'all'
   */
  queryTarget?: JsonTreeViewQueryTarget | undefined
  /**
   * Called with the number of matches 300 ms after the query last changed.
   */
  onMatchCountChange?: ((count: number) => void) | undefined
  /**
   * Whether Ctrl/Cmd+C on a focused item copies it.
   * @default true
   */
  copyable?: boolean | undefined
  /**
   * The text an item copies, in place of `getJsonTreeViewCopyText(node)`.
   */
  getCopyText?: ((node: JsonTreeViewNode) => string) | undefined
  /**
   * Called after a copy settles, with the node, the text and the failure (`null` on success).
   */
  onItemCopy?: ((details: JsonTreeViewCopyDetails) => void) | undefined
  /**
   * Event handler called when the focused item changes. `null` when focus leaves the tree.
   */
  onHighlightChange?: ((node: JsonTreeViewNode | null) => void) | undefined
  /**
   * Whether only the rows near the scroll position render: a flat tree in a Virtualizer that
   * fills the Root, whose height the app sets.
   * @default false
   */
  virtualized?: boolean | undefined
  /**
   * Virtualized only: called when navigation is about to move focus to the row of the node
   * `id` at `details.index`, which may not be mounted. Scroll it into view; focus follows.
   */
  onItemHighlighted?:
    | ((id: string, eventDetails: TreeRootHighlightEventDetails) => void)
    | undefined
  /**
   * Whether Down on the last item moves to the first, and Up on the first to the last.
   * @default false
   */
  loopFocus?: boolean | undefined
  /**
   * The texts: type descriptions, counts, copy and match announcements, and Tree's.
   */
  labels?: JsonTreeViewRootLabels | undefined
}

export namespace JsonTreeViewRoot {
  export type State = JsonTreeViewRootState
  export type Props = JsonTreeViewRootProps
  export type Labels = JsonTreeViewRootLabels
  export type ExpandedChangeEventDetails = JsonTreeViewExpandedChangeEventDetails
}
