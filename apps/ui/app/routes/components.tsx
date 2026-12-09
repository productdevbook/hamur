/**
 * `/components` (the Components board of 2026-11-05) in the docs shell: every page of
 * `lib/pages.ts`, filtered by name, one section per group in the boards' order, a card per page
 * with its part count from `scripts/ui/reports/docs/index.json` (left out when the data has none). The locked
 * components close the page under "Coming". `?q=` fills the filter (the not-found page's search
 * lands here). A card's thumbnail is the component's cover drawing; hovering or focusing the card
 * opens its technical sheet in a Preview Card (`lib/anatomy.generated.ts`, from
 * `scripts/anatomy/build.mjs`), both in the framework's colour.
 */
import { Input } from '@hamur/ui-react/input'
import { PreviewCard } from '@hamur/ui-react/preview-card'
import { useEffect, useState, type CSSProperties } from 'react'
import { useLoaderData, useSearchParams } from 'react-router'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import {
  DocsLayout,
  useFrameworkParam,
  type RailLink,
  type TocItem,
} from '../components/DocsLayout'
import { loadIndex } from '../lib/data'
import { anatomy } from '../lib/anatomy.generated'
import { coming, groups, pages, type DocPage } from '../lib/pages'
import { hrefOf } from '../lib/sections'
import '../lib/info-pages.css'
import '../lib/anatomy.css'

const DESCRIPTION = `${pages.length} unstyled, accessible components for React, Vue, Svelte, Solid and Angular, by group.`

export const meta = () => [
  { title: 'Components · hamur' },
  { name: 'description', content: DESCRIPTION },
]

/** What the page shares when its link is posted (`root.tsx`). */
export const handle = { share: { title: 'Components', text: DESCRIPTION } }

/** Each page's part count, from the generated API. */
export async function loader() {
  const index = await loadIndex()
  return { parts: Object.fromEntries(index.map((r) => [r.id, r.parts])) as Record<string, number> }
}

const LINKS: RailLink[] = [
  { href: '/compare/dialog', label: 'Compare frameworks', icon: 'code' },
  {
    href: `${GITHUB_URL}/issues/new?title=${encodeURIComponent('Component request: ')}`,
    label: 'Request a component',
    icon: 'list',
  },
]

const groupId = (name: string) => `g-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

export default function Components() {
  const { parts } = useLoaderData<typeof loader>()
  const [fw, setFramework] = useFrameworkParam()
  const [params] = useSearchParams()
  const [query, setQuery] = useState('')
  // The prerendered page has no query string: `?q=` is read once the page has hydrated.
  const initial = params.get('q')
  useEffect(() => {
    if (initial) setQuery(initial)
  }, [initial])

  const q = query.trim().toLowerCase()
  const shown = groups
    .map((g) => ({
      name: g.name,
      id: groupId(g.name),
      pages: g.pages.filter((p) => !q || p.label.toLowerCase().includes(q)),
    }))
    .filter((g) => g.pages.length > 0)
  const count = shown.reduce((n, g) => n + g.pages.length, 0)
  const toc: TocItem[] = shown.map((g) => ({ id: g.id, label: g.name }))

  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={toc} links={LINKS}>
      <p className="u-row u-eyebrow">
        Overview <span aria-hidden="true">·</span> {pages.length} components
      </p>
      <h1 className="u-h1" data-size="big">
        Components
      </h1>
      <p className="u-lead" data-wide="">
        Every part is unstyled and accessible, and renders the same in React, Vue, Svelte, Solid and
        Angular.
      </p>

      <div className="u-row u-mt ip-filter">
        <label className="u-row u-field">
          {SEARCH_ICON}
          <span className="sr">Filter components</span>
          <Input
            type="search"
            placeholder="Filter by name"
            value={query}
            onValueChange={(v) => setQuery(String(v))}
            data-ip-filter=""
          />
        </label>
        <span role="status" className="ip-count" data-ip-shown={count}>
          {count} of {pages.length}
        </span>
      </div>

      {shown.map((g) => (
        <section key={g.name} aria-labelledby={g.id} className="u-mt ip-group">
          <h2 id={g.id}>{g.name}</h2>
          <ul className="u-list ip-cards">
            {g.pages.map((p) => (
              <li key={p.id}>
                <ComponentCard
                  page={p}
                  href={hrefOf(fw.id, p.id)}
                  parts={parts[p.id]}
                  color={fw.color}
                />
              </li>
            ))}
          </ul>
        </section>
      ))}

      {count === 0 && (
        <p className="u-p u-mt" data-ip-none="">
          No component matches “{query.trim()}”.
        </p>
      )}

      {coming.length > 0 && (
        <p className="u-p u-mt ip-coming" data-ip-coming="">
          <b>Coming:</b> {coming.join(', ')}. {coming.length === 1 ? 'It has' : 'They have'} no page
          yet.
        </p>
      )}
    </DocsLayout>
  )
}

/**
 * A component's card: its cover drawing as the thumbnail, and its technical sheet in a Preview
 * Card on hover or focus. A page without a drawing keeps the name chip.
 */
function ComponentCard({
  page: p,
  href,
  parts,
  color,
}: {
  page: DocPage
  href: string
  parts: number | undefined
  color: string
}) {
  const drawing = anatomy[p.id]
  const body = (
    <>
      {drawing ? (
        <span
          className="u-stage ip-thumb"
          data-cover=""
          aria-hidden="true"
          dangerouslySetInnerHTML={{ __html: drawing.cover }}
        />
      ) : (
        <span className="u-stage ip-thumb" aria-hidden="true">
          <span>{p.label}</span>
        </span>
      )}
      <span className="u-row">
        <span className="ip-card-name">{p.label}</span>
        {parts != null && (
          <span className="u-meta" data-parts={parts}>
            {parts} {parts === 1 ? 'part' : 'parts'}
          </span>
        )}
      </span>
    </>
  )
  if (!drawing) {
    return (
      <a href={href} className="ip-card" data-component={p.id}>
        {body}
      </a>
    )
  }
  return (
    <PreviewCard.Root>
      <PreviewCard.Trigger
        href={href}
        className="ip-card"
        data-component={p.id}
        delay={250}
        closeDelay={120}
      >
        {body}
      </PreviewCard.Trigger>
      <PreviewCard.Portal>
        <PreviewCard.Positioner sideOffset={8} collisionPadding={12}>
          <PreviewCard.Popup
            className="ip-anatomy"
            style={{ '--accent': color } as CSSProperties}
            data-anatomy={p.id}
          >
            <div className="ip-sheet" dangerouslySetInnerHTML={{ __html: drawing.sheet }} />
          </PreviewCard.Popup>
        </PreviewCard.Positioner>
      </PreviewCard.Portal>
    </PreviewCard.Root>
  )
}

const SEARCH_ICON = (
  <svg width="15" height="15" viewBox="0 0 16 16" aria-hidden="true">
    <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" strokeWidth="1.5" />
    <path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
  </svg>
)
