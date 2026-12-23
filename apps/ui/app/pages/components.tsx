/**
 * `/components`: every page of `lib/pages.ts` by group, with a live look at the one the reader rests
 * on. The case on the wall filters it: a name (`?q=` fills it, where the not-found page's search
 * lands), a first letter (its key works too) and a group. The locked components close the page.
 */
import { read, useData, useHead, useRoute } from '@hamur/adapter-react'
import { getPartCounts } from '#server'
import { Input } from '@hamur/ui-react/input'
import { useEffect, useRef, useState } from 'react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { newComponents } from '../../../ui-showcase/src/shared'
import { Cap } from '../components/Cap'
import { Icon } from '../components/icons'
import { useFrameworkParam } from '../components/links'
import { Case, Wall } from '../components/parts'
import { Peek, usePeek } from '../components/Peek'
import { Shell } from '../components/Shell'
import { coming, groupId, groups, pages, type DocPage } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import { useShortcuts, useShortcutsOn } from '../lib/shortcuts'
import '../lib/components-page.css'

const DESCRIPTION = `${pages.length} unstyled, accessible components for React, Vue, Svelte, Solid and Angular, by group.`

export const reads = { parts: read(getPartCounts) }

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'Components', text: DESCRIPTION } }

const REQUEST = `${GITHUB_URL}/issues/new?title=${encodeURIComponent('Component request: ')}`

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']
const LETTERS: Record<string, number> = {}
for (const page of pages)
  LETTERS[page.label[0].toUpperCase()] = (LETTERS[page.label[0].toUpperCase()] ?? 0) + 1

const countOf = (n: number) => (n === 1 ? '1 component' : `${n} components`)

export default function Components() {
  const { parts } = useData(reads)
  useHead({ title: 'Components', meta: [{ name: 'description', content: DESCRIPTION }] })
  const framework = useFrameworkParam()
  const [fw] = framework
  const { query: search } = useRoute()
  const [query, setQuery] = useState('')
  const [letter, setLetter] = useState('')
  const [group, setGroup] = useState('')
  // The prerendered page has no query string: `?q=` is read once the page has hydrated.
  const initial = typeof search.q === 'string' ? search.q : null
  useEffect(() => {
    if (initial) setQuery(initial)
  }, [initial])

  const q = query.trim().toLowerCase()
  const shown = groups
    .filter((g) => !group || g.name === group)
    .map((g) => ({
      ...g,
      pages: g.pages.filter(
        (p) =>
          (!q || p.label.toLowerCase().includes(q)) &&
          (!letter || p.label[0].toUpperCase() === letter),
      ),
    }))
    .filter((g) => g.pages.length > 0)
  const count = shown.reduce((n, g) => n + g.pages.length, 0)
  const clear = () => {
    setQuery('')
    setLetter('')
    setGroup('')
  }

  const list = useRef<HTMLDivElement>(null)
  const peek = usePeek('combobox')
  return (
    <Shell area="components" framework={framework}>
      <Wall
        title={countOf(pages.length)}
        lead="Press a letter, or type a name. Each one has a page with a live example, its keys and its API."
      >
        <Case join className="ip-finder">
          <label className="ip-field">
            <Icon name="search" />
            <span className="sr">Filter components</span>
            <Input
              type="search"
              placeholder="Filter by name"
              value={query}
              onValueChange={(v) => {
                setQuery(String(v))
                setLetter('')
              }}
              data-ip-filter=""
            />
          </label>
          <Letters
            letter={letter}
            onLetter={(next) => {
              setLetter(next === letter ? '' : next)
              setQuery('')
              // The list may be above or below the window after a short answer.
              list.current?.scrollIntoView({ block: 'nearest' })
            }}
          />
          <div className="ip-chips" role="group" aria-label="Group">
            <button type="button" aria-pressed={!group} onClick={() => setGroup('')}>
              All
            </button>
            {groups.map((g) => (
              <button
                key={g.name}
                type="button"
                aria-pressed={group === g.name}
                onClick={() => setGroup(g.name)}
              >
                {g.name} <span>{g.pages.length}</span>
              </button>
            ))}
          </div>
        </Case>
      </Wall>

      <div ref={list} className="ip-listing" onClick={peek.onClick} {...peek.rest}>
        <div>
          <p className="ip-found">
            <span role="status" data-ip-shown={count}>
              <b>{count}</b> shown
            </span>
            {(q || letter || group) && (
              <button type="button" className="u-btn" data-variant="link" onClick={clear}>
                Show all
              </button>
            )}
          </p>
          {shown.map((g) => (
            <section key={g.name} aria-labelledby={groupId(g.name)}>
              <h2 id={groupId(g.name)}>{g.name}</h2>
              <ul className="ip-parts">
                {g.pages.map((p) => (
                  <Row
                    key={p.id}
                    page={p}
                    href={hrefOf(fw.id, p.id)}
                    parts={parts[p.id]}
                    peek={peek}
                  />
                ))}
              </ul>
            </section>
          ))}
          {count === 0 && (
            <p data-ip-none="">
              No component matches “{query.trim() || letter}”{group && ` in ${group}`}.
            </p>
          )}
          <section className="ip-more" aria-labelledby="not-yet">
            <h2 id="not-yet">Not here yet</h2>
            <p>
              {coming.length > 0 && (
                <span data-ip-coming="">
                  <b>Coming:</b> {coming.join(', ')}.{' '}
                </span>
              )}
              <a href={REQUEST}>Request a component</a> if yours is missing.
            </p>
          </section>
        </div>
        {!peek.inline && (
          <div>
            <Peek page={peek.page} href={hrefOf(fw.id, peek.page.id)} />
          </div>
        )}
      </div>
    </Shell>
  )
}

/** The letters a component's name starts with, as the keyboard has them. */
function Letters({ letter, onLetter }: { letter: string; onLetter: (letter: string) => void }) {
  const board = useRef<HTMLDivElement>(null)
  const [on, setOn] = useShortcutsOn()
  useShortcuts(board, (key) => {
    if (!LETTERS[key]) return false
    onLetter(key)
    return true
  })
  return (
    <div className="ip-letters">
      <div ref={board} role="group" aria-label="First letter">
        {ROWS.map((row) => (
          <div key={row}>
            {[...row].map((key) => (
              <Cap
                key={key}
                type="button"
                data-key={key}
                aria-pressed={letter === key}
                aria-keyshortcuts={on ? key : undefined}
                disabled={!LETTERS[key]}
                off={!LETTERS[key]}
                width={1}
                onClick={() => onLetter(key)}
              >
                <span>{key}</span>
                {LETTERS[key] && (
                  <>
                    <span className="sr">, </span>
                    <i>{LETTERS[key]}</i>
                    <span className="sr"> components</span>
                  </>
                )}
              </Cap>
            ))}
          </div>
        ))}
      </div>
      <label>
        <input type="checkbox" checked={on} onChange={(e) => setOn(e.currentTarget.checked)} />
        My keyboard presses them too
      </label>
    </div>
  )
}

function Row({
  page,
  href,
  parts,
  peek,
}: {
  page: DocPage
  href: string
  parts: number | undefined
  peek: ReturnType<typeof usePeek>
}) {
  const current = peek.page.id === page.id
  return (
    <>
      <li>
        <a
          href={href}
          className="ip-part"
          data-component={page.id}
          data-current={current || undefined}
        >
          <span>
            <b>{page.label}</b>
            {newComponents.has(page.id) && <span className="u-tag">new</span>}
            {parts != null && (
              <small data-parts={parts}>{parts === 1 ? '1 part' : `${parts} parts`}</small>
            )}
          </span>
          <span>{page.blurb || 'A provider: it renders nothing of its own.'}</span>
        </a>
      </li>
      {peek.inline && current && (
        <li className="ip-inline">
          <Peek page={page} href={href} />
        </li>
      )}
    </>
  )
}
