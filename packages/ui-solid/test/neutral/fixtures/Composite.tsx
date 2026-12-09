import { Dynamic } from '@solidjs/web'
import type { JSX } from '@solidjs/web'
import { merge, omit, untrack } from 'solid-js'
import { CompositeItem as Item } from '../../../src/composite/CompositeItem'
import { CompositeRoot as Root } from '../../../src/composite/CompositeRoot'

/**
 * Upstream's `CompositeRoot`, which its Combobox tests render around a combobox input: the roving
 * focus and arrow key navigation of the items below it. No Base UI part; it is the Composite part
 * with a `tag`.
 */
export function CompositeRoot(props: {
  orientation?: 'horizontal' | 'vertical' | 'both' | undefined
  tag?: string
  children?: JSX.Element
  [key: string]: unknown
}) {
  return (
    <Root
      {...(omit(props, 'tag') as any)}
      render={(rendered: any) => <Dynamic component={props.tag ?? 'div'} {...rendered} />}
    />
  )
}

/**
 * Upstream's `CompositeItem`: an item of the composite root above it. `props` are merged into the
 * element, as a `render` function passes them on.
 */
export function CompositeItem(props: {
  tag?: string
  props?: Record<string, any>[] | undefined
  children?: JSX.Element
  [key: string]: unknown
}) {
  // The render function passes its props once, when it creates the element.
  const part = merge(...(untrack(() => props.props ?? []) as object[]), omit(props, 'tag', 'props'))
  return (
    <Item
      {...(part as any)}
      render={(rendered: any) => <Dynamic component={props.tag ?? 'div'} {...rendered} />}
    />
  )
}
