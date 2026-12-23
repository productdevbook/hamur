/**
 * `/ui/components`: every component of the styled layer by group, with a live look at the one the
 * reader rests on and its command. An item of `packages/ui/registry.ts` links its page; a planned
 * one (`lib/ui-plan.ts`) is listed as coming soon, and Sonner and Typography, which are pages and
 * no items, close the list. A new registry item appears with no change here.
 */
import { read, useData, useHead, useHydrated, useRoute } from '@hamur/adapter-react'
import { Input } from '@hamur/ui-react/input'
import { getUiHome } from '#server'
import { useEffect, useState } from 'react'
import { frameworks, type FrameworkInfo } from '../../../../../ui-showcase/src/shared'
import { Icon } from '../../../components/icons'
import { Case, CopyButton, Wall } from '../../../components/parts'
import { usePeek } from '../../../components/Peek'
import { UiLayout, addCommand, registryDir } from '../../../components/UiLayout'
import { UiLook } from '../../../components/UiLook'
import { Wait } from '../../../components/Wait'
import { later } from '../../../lib/later'
import { useLookShape } from '../../../lib/look-shapes'
import { pageOf } from '../../../lib/pages'
import type { UiItem } from '../../../lib/ui-code'
import { DOCS_ONLY, POINTERS, UI_GROUPS, headlessOf, soonOf, titleOf } from '../../../lib/ui-plan'
import '../../../lib/components-page.css'
import '../../../lib/component-page.css'

const UiPeek = later(() =>
  import('../../../components/UiPeek').then((mod) => ({ default: mod.UiPeek })),
)

const groupId = (name: string) => `g-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`

export const reads = { page: read(getUiHome) }

export default function UiComponents() {
  const { items } = useData(reads).page
  useHead({ title: 'Components · UI', meta: [{ name: 'robots', content: 'noindex' }] })
  return <UiLayout>{(fw) => <List items={items} fw={fw} />}</UiLayout>
}

function List({ items, fw }: { items: UiItem[]; fw: FrameworkInfo }) {
  const { origin, tools } = useData(reads).page
  const { query: search } = useRoute()
  const [query, setQuery] = useState('')
  const [group, setGroup] = useState('')
  // The prerendered page has no query string: `?q=` is read once the page has hydrated.
  const initial = typeof search.q === 'string' ? search.q : null
  useEffect(() => {
    if (initial) setQuery(initial)
  }, [initial])
  const hydrated = useHydrated()
  const peek = usePeek(items[0].name)
  const shape = useLookShape('styled', peek.id)

  const byName = new Map(items.map((item) => [item.name, item]))
  const planned = new Set(UI_GROUPS.flatMap((g) => g.items))
  const more = items.filter((item) => !planned.has(item.name)).map((item) => item.name)
  const groups = [...UI_GROUPS, ...(more.length ? [{ name: 'More', items: more }] : [])].map(
    (g) => ({ name: g.name, items: g.items.flatMap((name) => byName.get(name) ?? []) }),
  )
  const q = query.trim().toLowerCase()
  const shown = groups
    .filter((g) => !group || g.name === group)
    .map((g) => ({
      ...g,
      items: g.items.filter((item) => !q || `${item.title} ${item.name}`.toLowerCase().includes(q)),
    }))
    .filter((g) => g.items.length > 0)
  const count = shown.reduce((n, g) => n + g.items.length, 0)
  const soon = soonOf(new Set(byName.keys()))
  const commandOf = (name: string) =>
    addCommand(fw.id, `${origin}/r/${registryDir(fw.id)}/${name}.json`, tools)
  const look = (item: UiItem) => {
    const about = { item, about: aboutOf(item), command: commandOf(item.name) }
    return (
      <Wait shape={shape} pending={!hydrated} around={(late) => <UiLook {...about}>{late}</UiLook>}>
        <UiPeek {...about} fw={fw} />
      </Wait>
    )
  }
  return (
    <>
      <Wall
        title={`${items.length} styled parts`}
        lead="Rest on a name, or tap it, to see the part. Its command is under the picture, and in its row."
      >
        <Case join className="ip-finder ui-finder">
          <label className="ip-field">
            <Icon name="search" />
            <span className="sr">Filter components</span>
            <Input
              type="search"
              placeholder="Filter by name"
              value={query}
              onValueChange={(v) => setQuery(String(v))}
              data-ui-filter=""
            />
          </label>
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
                {g.name} <span>{g.items.length}</span>
              </button>
            ))}
          </div>
        </Case>
      </Wall>
      <div className="ip-listing" onClick={peek.onClick} {...peek.rest}>
        <div>
          <p className="ip-found">
            <span role="status">
              <b>{count}</b> shown
            </span>
            {(q || group) && (
              <button
                type="button"
                className="u-btn"
                data-variant="link"
                onClick={() => {
                  setQuery('')
                  setGroup('')
                }}
              >
                Show all
              </button>
            )}
          </p>
          {shown.map((g) => (
            <section key={g.name} aria-labelledby={groupId(g.name)}>
              <h2 id={groupId(g.name)}>{g.name}</h2>
              <ul>
                {g.items.map((item) => (
                  <li key={item.name}>
                    <div className="ui-row" data-current={peek.id === item.name || undefined}>
                      <a
                        href={`/ui/components/${item.name}`}
                        data-component={item.name}
                        data-ui-item={item.name}
                        data-ready={item.ready.includes(fw.id) || undefined}
                      >
                        {item.title}
                      </a>
                      <Base item={item} fw={fw} />
                      <small>
                        {item.version}
                        {item.ready.length < frameworks.length &&
                          ` · ${item.ready.length} of ${frameworks.length} frameworks`}
                      </small>
                      <CopyButton
                        text={commandOf(item.name)}
                        said={`${item.title} command copied`}
                        aria-label={`Copy the command for ${item.title}`}
                      />
                    </div>
                    {peek.inline && peek.id === item.name && look(item)}
                  </li>
                ))}
              </ul>
            </section>
          ))}
          {count === 0 && <p>No styled component has that name.</p>}
          {soon.length > 0 && (
            <section className="ip-more" aria-labelledby="soon">
              <h2 id="soon">Coming soon</h2>
              <p>
                {soon.map((name, i) => (
                  <span key={name} data-ui-soon={name}>
                    {i > 0 && ', '}
                    {titleOf(name)}
                  </span>
                ))}
              </p>
            </section>
          )}
          <section className="ip-more" aria-labelledby="no-item">
            <h2 id="no-item">Not an item</h2>
            {Object.entries(POINTERS).map(([name, target]) => (
              <p key={name}>
                <a href={`/ui/components/${name}`} data-ui-pointer={name}>
                  {titleOf(name)}
                </a>
                : use {byName.get(target)?.title ?? titleOf(target)}, which stands in for it.
              </p>
            ))}
            {[...DOCS_ONLY].map((name) => (
              <p key={name}>
                <a href={`/ui/components/${name}`} data-ui-docs-only={name}>
                  {titleOf(name)}
                </a>{' '}
                is a page of class examples.
              </p>
            ))}
          </section>
        </div>
        {!peek.inline && <div>{look(byName.get(peek.id) ?? items[0])}</div>}
      </div>
    </>
  )
}

const headlessPage = (item: UiItem) => pageOf(headlessOf(item.name))

const aboutOf = (item: UiItem) =>
  headlessPage(item)?.blurb || 'Style only: no headless part under it.'

/** The headless component under an item. */
function Base({ item, fw }: { item: UiItem; fw: FrameworkInfo }) {
  const page = headlessPage(item)
  return page ? (
    <span>
      On <a href={`/docs/${page.id}?framework=${fw.id}`}>{page.label}</a>
    </span>
  ) : (
    <span>Style only</span>
  )
}
