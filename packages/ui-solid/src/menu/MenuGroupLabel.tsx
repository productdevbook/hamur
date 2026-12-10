import { merge, untrack, useContext } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { watchPre } from '../internals/popups/effects'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useMenuInstanceOrStandby } from './MenuRoot'
import { MenuGroupContext } from './parts'

export interface MenuGroupLabelProps extends PartProps<Record<string, never>> {
  id?: string | undefined
  [attribute: string]: any
}

/**
 * An accessible label that is automatically associated with its parent group.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Menu](https://base-ui.com/react/components/menu)
 */
export function MenuGroupLabel(props: MenuGroupLabelProps): JSX.Element {
  const id = useBaseUiId(() => props.id)
  const group = useContext(MenuGroupContext)
  if (!group) {
    throw new Error(
      'Base UI: MenuGroupContext is missing. Menu group parts must be used within <Menu.Group> or <Menu.RadioGroup>.',
    )
  }
  watchPre(
    id,
    (value) => {
      group.register(value)
      return () => group.register((current) => (current === value ? undefined : current))
    },
    { immediate: true },
  )
  return usePart(
    useMenuInstanceOrStandby(),
    'groupLabel',
    merge(props, {
      get id() {
        return id()
      },
      partKey: untrack(id),
    }) as UsePartProps,
    'div',
  )
}
