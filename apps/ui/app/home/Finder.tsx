/** Every component as a cap that leads to its page, by group or by name, with a live look beside. */
import { Input } from '@hamur/ui-react/input'
import { Fragment, useRef, useState, type KeyboardEvent } from 'react'
import { Cap } from '../components/Cap'
import { Icon } from '../components/icons'
import { Peek, usePeek } from '../components/Peek'
import { groups, pages, type DocPage } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import type { Copy } from './copy'

export function Finder({ t, fw }: { t: Pick<Copy, 'find'>; fw: string }) {
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('Inputs')
  const peek = usePeek('combobox')
  const list = useRef<HTMLDivElement>(null)
  const q = query.trim().toLowerCase()
  const shows = (page: DocPage, name: string) =>
    q ? page.label.toLowerCase().includes(q) : name === group
  const none = q && !pages.some((page) => page.label.toLowerCase().includes(q))
  const look = (
    <Peek
      page={peek.page}
      href={hrefOf(fw, peek.page.id)}
      words={{ open: t.find.open.replace('{name}', peek.page.label), none: t.find.nokeys }}
    />
  )
  return (
    <>
      <div className="hm-head">
        <h2>{t.find.title}</h2>
        <label className="hm-field">
          <Icon name="search" />
          <span className="sr">{t.find.label}</span>
          <Input
            type="search"
            autoComplete="off"
            placeholder={t.find.filter.replace('{n}', String(pages.length))}
            value={query}
            onValueChange={(value) => setQuery(String(value))}
            onKeyDown={(e) => {
              if (e.key !== 'Enter' && e.key !== 'ArrowDown') return
              e.preventDefault()
              list.current?.querySelector<HTMLElement>('li:not([hidden]) > a')?.focus()
            }}
            data-hm-filter=""
          />
        </label>
      </div>
      <div className="hm-groups" role="group" aria-label={t.find.group}>
        {groups.map((g) => (
          <button
            key={g.name}
            type="button"
            aria-pressed={!q && group === g.name}
            onClick={() => {
              setQuery('')
              setGroup(g.name)
            }}
          >
            {t.find.groups[g.name] ?? g.name} <span>{g.pages.length}</span>
          </button>
        ))}
      </div>
      <div className="hm-find" onClick={peek.onClick} {...peek.rest}>
        <div ref={list} onKeyDown={moveFocus}>
          <ul>
            {groups.flatMap((g) =>
              g.pages.map((page) => {
                const current = peek.page.id === page.id
                const shown = shows(page, g.name)
                return (
                  <Fragment key={page.id}>
                    <li hidden={!shown}>
                      <Cap
                        size={44}
                        href={hrefOf(fw, page.id)}
                        data-component={page.id}
                        lit={current}
                      >
                        <span>{page.label}</span>
                      </Cap>
                    </li>
                    {shown && current && peek.inline && <li className="hm-inline">{look}</li>}
                  </Fragment>
                )
              }),
            )}
          </ul>
          <p role="status">{none ? t.find.none : ''}</p>
        </div>
        {!peek.inline && <div>{look}</div>}
      </div>
    </>
  )
}

/** The arrow keys go to the cap on that side. */
function moveFocus(e: KeyboardEvent<HTMLElement>) {
  const from = (e.target as Element).closest<HTMLElement>('li > a[data-component]')
  if (!from || !e.key.startsWith('Arrow')) return
  const all = [...e.currentTarget.querySelectorAll<HTMLElement>('li:not([hidden]) > a')]
  const at = all.indexOf(from)
  const box = from.getBoundingClientRect()
  const middle = box.left + box.width / 2
  const beside = (step: number) => {
    const row = all
      .map((el) => ({ el, box: el.getBoundingClientRect() }))
      .filter((one) => (one.box.top - box.top) * step > box.height / 2)
    const top = Math.min(...row.map((one) => one.box.top * step)) * step
    return row
      .filter((one) => Math.abs(one.box.top - top) < box.height / 2)
      .map((one) => ({ el: one.el, off: Math.abs(one.box.left + one.box.width / 2 - middle) }))
      .toSorted((a, b) => a.off - b.off)[0]?.el
  }
  const to = {
    ArrowLeft: all[at - 1],
    ArrowRight: all[at + 1],
    ArrowUp: beside(-1),
    ArrowDown: beside(1),
  }[e.key]
  if (!to) return
  e.preventDefault()
  to.focus()
}
