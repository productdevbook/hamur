import { createComponent, createMemo, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { ComboboxCollection } from './ComboboxCollection'
import { parts } from './ComboboxRoot'

export interface ComboboxListState {
  empty: boolean
}

export interface ComboboxListProps extends Omit<PartProps<ComboboxListState>, 'children'> {
  children?: JSX.Element | ((item: any, index: number) => JSX.Element)
  [attribute: string]: any
}

/**
 * A list container for the items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Combobox](https://base-ui.com/react/components/combobox)
 */
export function ComboboxList(props: ComboboxListProps): JSX.Element {
  // Read once: a JSX children getter creates its nodes on every read.
  const children = createMemo(() => props.children)
  return createComponent(
    parts.List,
    merge(omit(props, 'children'), {
      get children() {
        const child = children()
        // A function child is the closed template: an implicit Collection of the filtered items.
        // A function without parameters is an accessor of JSX (as Solid's `children` helper reads
        // it), not a template.
        if (typeof child === 'function' && child.length > 0) {
          return createComponent(ComboboxCollection, {
            children: child as (item: any, index: number) => JSX.Element,
          })
        }
        return child
      },
    }) as never,
  )
}
