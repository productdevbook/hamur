import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMenuInstance } from './MenuRoot'

export interface MenuListProps extends PartProps<Record<string, never>> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * A container for the menu items. In a filterable menu it holds the items the query filters,
 * while the popup holds the input.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuList(props: MenuListProps): JSX.Element {
  return usePart(
    useMenuInstance(),
    'list',
    merge(props, {
      get named() {
        return Boolean(props['aria-label'] || props['aria-labelledby'])
      },
    }) as UsePartProps,
    'div',
  )
}
