import {
  createComponent,
  createEffect,
  createMemo,
  For,
  merge,
  omit,
  onCleanup,
  Show,
  untrack,
} from 'solid-js'
import type { JSX } from '@solidjs/web'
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
import type { JsonTreeViewApi } from '@hamur/ui-dom/json-tree-view'
import { treePrimitive } from '@hamur/ui-dom/tree'
import { useDirection } from '../direction-provider'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { instanceContext, usePart, usePrimitive, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { TreeEmpty } from '../tree/TreeEmpty'
import { treeHostOf, useTreeRows } from '../tree/TreeRoot'
import type {
  TreeRootExpandedChangeEventDetails,
  TreeRootHighlightEventDetails,
} from '../tree/TreeRoot'
import { Virtualizer } from '../virtualizer/Virtualizer'
import { VirtualizerHostProvider } from '../virtualizer/context'
import { JsonTreeViewRootContextProvider, useJsonDerived } from './context'
const TreeInstanceContext = instanceContext(treePrimitive)
const selectHostActive = (state: { hostActive: boolean }) => state.hostActive
const OPTIONS = [
  'value',
  'expanded',
  'defaultExpanded',
  'onExpandedChange',
  'defaultExpandedDepth',
  'sortKeys',
  'rangeThreshold',
  'query',
  'queryTarget',
  'onMatchCountChange',
  'copyable',
  'getCopyText',
  'onItemCopy',
  'onHighlightChange',
  'onItemHighlighted',
  'virtualized',
  'loopFocus',
  'labels',
] as const

function renderNothing() {
  return null
}

/**
 * A read-only tree of one value that came from JSON: objects and arrays open and close,
 * primitives show their type, and the focused value is copied with Ctrl/Cmd+C.
 * Renders a `<div>` element, followed by the status region and the type descriptions.
 *
 * Not in upstream (decision 73, `docs/design/log/json-tree-view.md`).
 */
export function JsonTreeViewRoot(props: JsonTreeViewRootProps): JSX.Element {
  const direction = useDirection()
  const baseId = useBaseUiId(() => props.id)
  const instance = usePrimitive(jsonTreeViewPrimitive, () => {
    const options: Record<string, unknown> = {}
    for (const name of OPTIONS) options[name] = props[name]
    return {
      ...options,
      defaultExpandedDepth: props.defaultExpandedDepth ?? 1,
      sortKeys: props.sortKeys ?? false,
      rangeThreshold: props.rangeThreshold ?? 100,
      query: props.query ?? '',
      queryTarget: props.queryTarget ?? 'all',
      copyable: props.copyable ?? true,
      virtualized: props.virtualized ?? false,
      loopFocus: props.loopFocus ?? false,
      direction: direction(),
      baseId: baseId(),
    } as never
  }) as unknown as AnyInstance
  const api = instance.api as unknown as JsonTreeViewApi
  const hostActive = useSelect(instance, selectHostActive)
  const isVirtualized = () => (props.virtualized ?? false) || hostActive()

  createEffect(
    () => props.children,
    (children) => checkJsonTreeViewParts({ part: 'Root', value: children }),
  )

  const nameCheck = new TreeNameCheck()
  onCleanup(() => nameCheck.dispose())
  createEffect(
    () => props['aria-labelledby'] ?? props['aria-label'],
    (accessibleName) => nameCheck.check(accessibleName),
  )

  const template = () =>
    typeof props.children === 'function' ? props.children : (renderNothing as never)
  const rows = useTreeRows(instance, () => api.json.getTreeParams().items)
  const state = createMemo(() => ({
    collection: rows(),
    groups: null,
    activeItem: null,
    columns: null,
  }))
  const roots = useJsonDerived(
    instance,
    () => api.getRoots(),
    (s, options) =>
      void [
        s.revision,
        s.expanded,
        options.value,
        options.query,
        options.queryTarget,
        options.sortKeys,
      ],
  )
  const noMatches = useJsonDerived(
    instance,
    () => api.getLabels().noMatches,
    (_, options) => void options.labels,
  )
  const descriptions = useJsonDerived(
    instance,
    () => api.getDescriptions(),
    (_, options) => void [options.value, options.sortKeys, options.labels],
  )
  const renderRow = (row: TreeRow) => {
    const node = api.getNode(row.value)
    return node ? untrack(() => template()(node)) : null
  }

  return createComponent(TreeInstanceContext, {
    value: instance,
    get children() {
      return [
        createComponent(JsonTreeViewRootContextProvider, {
          value: { template, virtualized: isVirtualized },
          get children() {
            return usePart(
              instance,
              'root',
              merge(omit(props, ...OPTIONS, 'children'), {
                get children() {
                  return createComponent(VirtualizerHostProvider, {
                    host: treeHostOf(instance, 'JsonTreeView'),
                    state,
                    get children() {
                      return [
                        <Show
                          when={isVirtualized()}
                          fallback={
                            <For each={roots()}>{(node) => untrack(() => template()(node))}</For>
                          }
                        >
                          {createComponent(Virtualizer, {
                            scrollElement: null,
                            children: renderRow,
                          })}
                        </Show>,
                        createComponent(TreeEmpty, {
                          get children() {
                            return noMatches()
                          },
                        }),
                      ]
                    },
                  })
                },
              }) as UsePartProps,
              'div',
            )
          },
        }),
        usePart(instance, 'status', {} as UsePartProps, 'div'),
        usePart(
          instance,
          'descriptions',
          {
            get children() {
              return (
                <For each={descriptions()} keyed={(description) => description.type}>
                  {(description) => <span id={description().id}>{description().text}</span>}
                </For>
              )
            },
          } as UsePartProps,
          'div',
        ),
      ]
    },
  })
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

export interface JsonTreeViewRootProps
  extends
    Omit<PartProps<JsonTreeViewRootState>, 'children'>,
    Omit<
      JSX.HTMLAttributes<HTMLDivElement>,
      'class' | 'style' | 'ref' | 'children' | 'id' | 'defaultValue' | 'value'
    > {
  id?: string | undefined
  /**
   * The value shown. It is never changed by the component.
   */
  value: unknown
  /**
   * The row of a node: called for each top-level node, by each Group for its members, and by
   * the Virtualizer for each visible row when `virtualized`.
   */
  children: (node: JsonTreeViewNode) => JSX.Element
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
