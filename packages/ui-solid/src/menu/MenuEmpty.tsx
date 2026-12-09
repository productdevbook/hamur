import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMenuFilterInstance } from './parts'

export interface MenuEmptyProps extends PartProps<Record<string, never>> {
  [attribute: string]: any
}

/**
 * A message shown when the menu has no matching items.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuEmpty(props: MenuEmptyProps): JSX.Element {
  return usePart(useMenuFilterInstance('Empty'), 'empty', props as UsePartProps, 'div')
}
