import { createMemo, createUniqueId, merge, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { CascaderRowContext, cascaderApi, useCascaderInstance } from './context'

const selectRevision = (state: { revision: number }) => state.revision

/**
 * The item's text: its label, or its path in the search results.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Cascader](https://base-ui.com/react/components/cascader)
 */
export function CascaderItemText(props: CascaderItemTextProps): JSX.Element {
  const instance = useCascaderInstance('ItemText')
  const row = useContext(CascaderRowContext)
  if (!instance) return null
  const revision = useSelect(instance, selectRevision)
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return usePart(
    instance,
    'itemText',
    merge(props, {
      partKey: createUniqueId(),
      get row() {
        return row?.()
      },
      get children() {
        const child = children()
        if (child != null) return child
        revision()
        const current = row?.()
        return current
          ? cascaderApi(instance).controller.getItemText(
              current.value,
              Boolean(current.column?.results),
            )
          : null
      },
    }) as UsePartProps,
    'span',
  )
}

export interface CascaderItemTextState {}

export interface CascaderItemTextProps
  extends
    PartProps<CascaderItemTextState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace CascaderItemText {
  export type State = CascaderItemTextState
  export type Props = CascaderItemTextProps
}
