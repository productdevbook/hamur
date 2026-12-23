import { Link, useRoute } from '@hamur/adapter-react'
import { createElement, type ComponentProps } from 'react'

/** A site link marked `aria-current="page"` while its page is on screen, whatever the query. */
export function NavLink({ to, ...rest }: { to: string } & Omit<ComponentProps<'a'>, 'href'>) {
  const { path } = useRoute()
  const active = path.replace(/\/+$/, '') === to.split(/[?#]/)[0].replace(/\/+$/, '')
  return createElement(Link, { to, ...rest, 'aria-current': active ? 'page' : undefined })
}
