import { Link, useRoute } from '@hamur/adapter-react'
import { createElement, type ComponentProps } from 'react'

/** When a link's page loads ahead of the click: as the reader comes to it, never because it is in view. */
export const AHEAD = { interaction: true, tap: true } as const

/** A site link marked `aria-current="page"` while its page is on screen, whatever the query. */
export function NavLink({ to, ...rest }: { to: string } & Omit<ComponentProps<'a'>, 'href'>) {
  const { path } = useRoute()
  const active = path.replace(/\/+$/, '') === to.split(/[?#]/)[0].replace(/\/+$/, '')
  return createElement(Link, {
    to,
    prefetchOn: AHEAD,
    ...rest,
    'aria-current': active ? 'page' : undefined,
  })
}
