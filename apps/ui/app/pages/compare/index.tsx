/**
 * `/compare`: the components with a Compare page by their size in one framework, with a live look at
 * the one the reader rests on. `?component=<id>` (the showcase's form of the link) goes to that
 * component's Compare page, or to its docs page when it has none.
 */
/// <reference path="../../lib/ui-virtual.d.ts" />
import { read, useData, useHead, useRouter } from '@hamur/adapter-react'
import { getCompareIndex } from '#server'
import { Input } from '@hamur/ui-react/input'
import { useEffect, useState, type CSSProperties } from 'react'
import { Cap } from '../../components/Cap'
import { Icon } from '../../components/icons'
import { useFrameworkParam } from '../../components/links'
import { Case, Wall } from '../../components/parts'
import { Peek, usePeek } from '../../components/Peek'
import { Shell } from '../../components/Shell'
import { ORDER, compareHref, type CompareRow } from '../../lib/compare'
import { fwLabel, kib, type Fw } from '../../lib/data'
import { NOT_MEASURED } from '../../lib/metrics'
import { pageOf } from '../../lib/pages'
import '../../lib/compare-page.css'

const DESCRIPTION =
  'Every component with a popup, live in React, Vue, Svelte, Angular and Solid side by side, with its size in each.'

export const reads = { rows: read(getCompareIndex) }
export const meta = { share: { title: 'Compare', text: DESCRIPTION } }

const WORDS = { open: 'Run it in all five', none: 'It lists no keys of its own.' }
const SORTS = [
  ['size', 'Size'],
  ['name', 'Name'],
] as const

const sizeText = (size: number | null) => (size == null ? NOT_MEASURED : `${kib(size)} KiB`)
const share = (size: number | null, of: number) =>
  ({ '--share': `${((size ?? 0) / of) * 100}%` }) as CSSProperties

export default function CompareIndex() {
  const { rows } = useData(reads)
  useHead({ title: 'Compare', meta: [{ name: 'description', content: DESCRIPTION }] })
  useOldLinks(rows)
  const framework = useFrameworkParam()
  const [chosen, setFramework] = framework
  const fw: Fw = chosen.id === 'web' ? 'react' : (chosen.id as Fw)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<(typeof SORTS)[number][0]>('size')
  const peek = usePeek('dialog')

  const max = Math.max(...rows.flatMap((row) => Object.values(row.sizes).map((size) => size ?? 0)))
  const q = query.trim().toLowerCase()
  const shown = rows
    .filter((row) => !q || row.label.toLowerCase().includes(q))
    .toSorted((a, b) =>
      sort === 'name'
        ? a.label.localeCompare(b.label, 'en')
        : (a.sizes[fw] ?? Infinity) - (b.sizes[fw] ?? Infinity),
    )
  const look = (id: string) => {
    const row = rows.find((one) => one.id === id)
    return (
      <Peek page={peek.page} href={compareHref(id, fw)} words={WORDS}>
        {row && <FiveSizes row={row} fw={fw} />}
      </Peek>
    )
  }
  return (
    <Shell area="components" framework={framework}>
      <Wall
        title="Same part, five frameworks"
        lead={`${rows.length} components open and close something, so their events can be read side by side. Pick one to run it in React, Vue, Svelte, Angular and Solid at once.`}
      >
        <Case join className="cx-case">
          <div role="group" aria-labelledby="cx-sizes">
            <p id="cx-sizes">Sizes for</p>
            {ORDER.map((id) => (
              <Cap
                key={id}
                size={50}
                aria-pressed={id === fw}
                onClick={() => setFramework(id)}
                data-cmp-fw={id}
              >
                {fwLabel(id)}
              </Cap>
            ))}
          </div>
          <div role="group" aria-labelledby="cx-sort">
            <p id="cx-sort">Sort by</p>
            {SORTS.map(([id, label]) => (
              <Cap
                key={id}
                size={50}
                aria-pressed={id === sort}
                onClick={() => setSort(id)}
                data-cmp-sort={id}
              >
                {label}
              </Cap>
            ))}
          </div>
        </Case>
      </Wall>
      <div className="cx-list" onClick={peek.onClick} {...peek.rest}>
        <div>
          <label className="cx-filter">
            <Icon name="search" />
            <span className="sr">Filter components</span>
            <Input
              type="search"
              placeholder={`Filter ${rows.length} components`}
              value={query}
              onValueChange={(v) => setQuery(String(v))}
              data-cmp-filter=""
            />
          </label>
          <p className="u-muted" role="status" data-cmp-shown={shown.length}>
            {q && `${shown.length} of ${rows.length}. `}
            {sort === 'size' ? 'Lightest first' : 'By name'}, gzip with core and dom, {fwLabel(fw)}
          </p>
          <ul>
            {shown.map((row) => {
              const current = row.id === peek.id
              return (
                <li key={row.id}>
                  <a
                    href={compareHref(row.id, fw)}
                    data-component={row.id}
                    data-current={current ? '' : undefined}
                  >
                    <Cap size={42} lit={current}>
                      {row.label}
                    </Cap>
                    <span className="cx-bar" style={share(row.sizes[fw], max)} />
                    <span>{sizeText(row.sizes[fw])}</span>
                  </a>
                  {peek.inline && current && look(row.id)}
                </li>
              )
            })}
          </ul>
          {!shown.length && <p>No component here is named “{query.trim()}”.</p>}
        </div>
        {!peek.inline && <div>{look(peek.id)}</div>}
      </div>
    </Shell>
  )
}

/** The component's size in each framework, the chosen one in the wall's color. */
function FiveSizes({ row, fw }: { row: CompareRow; fw: Fw }) {
  const max = Math.max(...ORDER.map((id) => row.sizes[id] ?? 0), 1)
  return (
    <dl className="cx-five" aria-label="Gzip with core and dom, in five frameworks">
      {ORDER.map((id) => (
        <div key={id} data-current={id === fw ? '' : undefined}>
          <dt>{fwLabel(id)}</dt>
          <dd style={share(row.sizes[id], max)}>{sizeText(row.sizes[id])}</dd>
        </div>
      ))}
    </dl>
  )
}

function useOldLinks(rows: CompareRow[]) {
  const { navigate } = useRouter()
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const id = params.get('component')
    if (!id) return
    params.delete('component')
    const search = params.size ? `?${params}` : ''
    if (rows.some((row) => row.id === id))
      void navigate(`/compare/${id}${search}`, { replace: true })
    else
      void import('virtual:docs/hosts').then(({ hosts }) => {
        if (pageOf(id) || id in hosts)
          void navigate(`/docs/${id}${search}`, { replace: true })
      })
  }, [navigate, rows])
}
