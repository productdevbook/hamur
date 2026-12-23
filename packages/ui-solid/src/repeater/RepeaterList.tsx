import { For, createMemo, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { RepeaterListState as CoreRepeaterListState, RepeaterRow } from '@hamur/ui-core'
import { selectRepeaterRows } from '@hamur/ui-dom/repeater'
import type { RepeaterOptions, RepeaterView } from '@hamur/ui-dom/repeater'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useRepeaterInstance } from './context'

const selectValue = (state: any) => state.value as readonly unknown[]
const selectRemoval = (state: any) => state.removal as unknown
const selectName = (_: unknown, options: any) => options.name as string | undefined
const selectGetItemKey = (_: unknown, options: any) => options.getItemKey as unknown

/** An item as the function child gets it: an object's properties stay those of its row. */
function itemOf(read: () => RepeaterRow) {
  const first = read().item as unknown
  if (typeof first !== 'object' || first === null) return first
  return new Proxy(first, { get: (_, key) => (read().item as Record<PropertyKey, unknown>)[key] })
}

/**
 * The list of the rows. Its children are a function that renders an Item for a row.
 * Renders a `<ul>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export function RepeaterList(props: RepeaterListProps): JSX.Element {
  const instance = useRepeaterInstance()
  const value = useSelect(instance, selectValue)
  const removal = useSelect(instance, selectRemoval)
  const name = useSelect(instance, selectName)
  const getItemKey = useSelect(instance, selectGetItemKey)
  const rows = createMemo(() => {
    void [value(), removal(), name(), getItemKey()]
    return untrack(() =>
      selectRepeaterRows(
        instance.state as unknown as RepeaterView,
        instance.options as unknown as RepeaterOptions,
      ),
    )
  })
  const byKey = createMemo(() => new Map(rows().map((row) => [row.key, row])))
  const keys = createMemo(() => rows().map((row) => row.key))
  const children = createMemo(() => props.children)
  return usePart(
    instance,
    'list',
    merge(omit(props, 'children'), {
      get children() {
        const child = children()
        if (typeof child !== 'function' || child.length === 0) return child as JSX.Element
        const render = child as (item: unknown, row: RepeaterRow) => JSX.Element
        return (
          <For each={keys()}>
            {(key) => {
              let last = untrack(() => byKey().get(key)!)
              const read = () => (last = byKey().get(key) ?? last)
              const row: RepeaterRow = {
                key,
                get item() {
                  return read().item
                },
                get index() {
                  return read().index
                },
                get removed() {
                  return read().removed
                },
                name: (field) => read().name(field),
              }
              return untrack(() => render(itemOf(read), row))
            }}
          </For>
        )
      },
    }) as UsePartProps,
    'ul',
  )
}

export interface RepeaterListState extends CoreRepeaterListState {}

export interface RepeaterListProps
  extends
    Omit<PartProps<RepeaterListState>, 'children'>,
    Omit<JSX.HTMLAttributes<HTMLUListElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * A function that renders an Item for each row, the removed one included while its removal can
   * be undone.
   */
  children?: JSX.Element | ((item: any, row: RepeaterRow) => JSX.Element)
}

export namespace RepeaterList {
  export type State = RepeaterListState
  export type Props = RepeaterListProps
}
