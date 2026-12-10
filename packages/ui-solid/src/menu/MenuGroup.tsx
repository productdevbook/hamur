import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useMenuGroupPart } from './parts'

export interface MenuGroupProps extends PartProps<Record<string, never>> {
  [attribute: string]: any
}

/**
 * Groups related menu items with the corresponding label.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuGroup(props: MenuGroupProps): JSX.Element {
  return useMenuGroupPart('group', props)
}
