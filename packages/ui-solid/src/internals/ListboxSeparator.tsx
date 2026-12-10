import { createComponent, createUniqueId, merge, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { Primitive } from '@hamur/ui-core/primitive/index'
import { ATTRS, Element } from './Element'
import type { PartProps } from './Element'
import { instanceContext, usePart } from './primitive'
import type { UsePartProps } from './primitive'
import { createState } from './state'

export interface ListboxSeparatorState {
  /** The orientation of the separator. */
  orientation: 'horizontal' | 'vertical'
}

export interface ListboxSeparatorProps extends PartProps<ListboxSeparatorState> {
  /**
   * The orientation of the separator.
   * @default 'horizontal'
   */
  orientation?: 'horizontal' | 'vertical' | undefined
  [attribute: string]: any
}

const CONSUMED = ['orientation']

/**
 * A visual separator between the items of a listbox (Select, Combobox).
 * Renders a `<div>` element.
 */
export function ListboxSeparator(props: ListboxSeparatorProps) {
  const state = createState<ListboxSeparatorState>(() => ({
    orientation: props.orientation ?? 'horizontal',
  }))
  return (
    <Element
      tag="div"
      state={state}
      part={props}
      consumed={CONSUMED}
      props={() => [{ role: 'presentation' }, ATTRS]}
    />
  )
}

/** A list's Separator: the `separator` slot of the root of `primitive` it is in, a plain element outside one. */
export const listSeparator = (primitive: Primitive, keyed: boolean) =>
  function Separator(props: ListboxSeparatorProps): JSX.Element {
    const instance = useContext(instanceContext(primitive))
    if (!instance) return createComponent(ListboxSeparator, props)
    const part = keyed ? merge(props, { partKey: createUniqueId() }) : props
    return usePart(instance, 'separator', part as UsePartProps, 'div')
  }
