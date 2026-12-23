/** The sidebar's groups: in the column beside a page, and in the phone's menu. */
import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { useRoute } from '@hamur/adapter-react'
import type { NavEntry, NavGroup } from '../lib/nav'
import { NavLink } from './NavLink'

const here = (path: string, entry: NavEntry) =>
  !!entry.href && entry.href.split(/[?#]/)[0] === path.replace(/\/+$/, '')

export function SideGroups({ groups }: { groups: NavGroup[] }) {
  const { path } = useRoute()
  return groups.map((group) => (
    <nav key={group.title} aria-label={group.title}>
      <h2>{group.title}</h2>
      {group.entries.length > 0 && <Entries entries={group.entries} />}
      {group.sets?.map((set) => (
        <details key={set.name} open={set.entries.some((entry) => here(path, entry))}>
          <summary>
            {set.name}
            <span>{set.entries.length}</span>
          </summary>
          <Entries entries={set.entries} />
        </details>
      ))}
    </nav>
  ))
}

function Entries({ entries }: { entries: NavEntry[] }) {
  return (
    <ul>
      {entries.map((entry) => (
        <li key={entry.label}>
          {entry.href ? (
            <NavLink to={entry.href}>
              {entry.label}
              {entry.tag && <span className="u-tag">{entry.tag}</span>}
              {entry.count && (
                <span className="u-tag" data-count="">
                  {entry.count}
                </span>
              )}
            </NavLink>
          ) : (
            <span>
              {entry.label} {entry.tag && <span className="u-tag">{entry.tag}</span>}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}

/** Each page renders its own shell, so the sidebar's position outlives the element here. */
let top = 0

/** The column: it keeps its position from page to page, with the current page's link in view. */
export function Side({ children }: { children: ReactNode }) {
  const column = useRef<HTMLElement>(null)
  const { path } = useRoute()
  useLayoutEffect(() => {
    const box = column.current
    if (!box) return
    if (top) box.scrollTop = top
    const link = box.querySelector('[aria-current="page"]')?.getBoundingClientRect()
    if (!link) return
    const view = box.getBoundingClientRect()
    if (link.top < view.top || link.bottom > view.bottom) {
      box.scrollTop += link.top - view.top - (view.height - link.height) / 2
    }
  }, [path])
  return (
    <aside
      ref={column}
      className="ds-side"
      aria-label="Site"
      onScroll={(e) => {
        top = e.currentTarget.scrollTop
      }}
    >
      <div className="ds-nav">{children}</div>
    </aside>
  )
}
