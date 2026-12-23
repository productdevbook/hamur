/** The releases of both products: the newest of each open, the older ones closed. */
import { useHead } from '@hamur/adapter-react'
import { useEffect, useState } from 'react'
import type { ChangelogData, ShownRelease } from '../../server/home'
import { Cap } from '../components/Cap'
import { useFrameworkParam } from '../components/links'
import { Case, Command, Wall } from '../components/parts'
import { Shell } from '../components/Shell'
import { useCopyCode } from '../lib/copy-code'
import type { ReceiptGroup, ReceiptLine } from './receipts'
import '../lib/changelog.css'

const SHOWS = ['all', 'ui', 'server', 'breaking'] as const
type Show = (typeof SHOWS)[number]

const fits = (show: Show, { kind, breaking }: ShownRelease) =>
  show === 'all' || (show === 'breaking' ? breaking.length > 0 : kind.toLowerCase() === show)

type Words = ChangelogData['t']['changelog']

export default function Changelog({ t, older, releases }: ChangelogData) {
  const words = t.changelog
  useHead({ title: words.title, meta: [{ name: 'description', content: words.text }] })
  const framework = useFrameworkParam()
  const [show, setShow] = useState<Show>('all')
  const [open, setOpen] = useState<string[]>([])
  const [copied, onCode] = useCopyCode()
  const english = words.english ? 'en' : undefined
  const newest = (['UI', 'Server'] as const).map((kind) =>
    releases.find((release) => release.kind === kind)!,
  )
  const shown = releases.filter((release) => fits(show, release)).length

  const choose = (next: Show) => {
    setShow(next)
    if (next === 'breaking')
      setOpen(releases.filter(({ breaking }) => breaking.length > 0).map(({ id }) => id))
  }

  useEffect(() => {
    const go = () => {
      const id = window.location.hash.slice(1)
      const asked = SHOWS.find((one) => one === id)
      if (asked) return setShow(asked)
      // The addresses of releases when the page had UI's only.
      const old = id.match(/^v(\d.*)/)
      if (old) return window.location.replace(`#ui-${old[1]}`)
      const release = releases.find((one) => one.id === id)
      if (!release) return
      setShow('all')
      setOpen((now) => (now.includes(id) ? now : [...now, id]))
      requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView())
    }
    go()
    window.addEventListener('hashchange', go)
    return () => window.removeEventListener('hashchange', go)
  }, [releases])

  return (
    <Shell area="changelog" t={t} path="/changelog" framework={framework}>
      <Wall title={words.title} lead={words.text}>
        <ul className="cl-latest">
          {newest.map(({ id, kind, version, shown }) => (
            <li key={id}>
              <a href={`#${id}`}>
                <span className="cl-version" aria-hidden="true">
                  {version.split('.').map((part, i) => (
                    <Cap key={i} lit={i === 0}>
                      {part}
                    </Cap>
                  ))}
                </span>
                <span>
                  Hamur {kind} {version}, {shown}
                </span>
              </a>
            </li>
          ))}
        </ul>
        <Case join className="cl-case">
          <div role="group" aria-label={words.show} data-k="pick">
            {SHOWS.map((id) => (
              <Cap key={id} size={58} aria-pressed={id === show} onClick={() => choose(id)}>
                <span>
                  {id === 'ui' ? 'UI' : id === 'server' ? 'Server' : words[id]}{' '}
                  {releases.filter((release) => fits(id, release)).length}
                </span>
              </Cap>
            ))}
          </div>
          <p role="status">
            {(show === 'breaking' ? words.breaks : words.shown).replace('{n}', String(shown))}
          </p>
        </Case>
      </Wall>
      {/* The click handler is only for the code blocks' Copy buttons, which are buttons. */}
      <div className="cl-page" onClick={onCode}>
        {words.english && <p className="cl-english">{words.english}</p>}
        <div className="cl-newest">
          {newest.map((release) => (
            <article
              key={release.id}
              id={release.id}
              data-release
              hidden={!fits(show, release)}
              aria-labelledby={`${release.id}-title`}
            >
              <h2 id={`${release.id}-title`}>
                {release.kind} {release.version}
              </h2>
              <p className="cl-when">
                <time dateTime={release.date}>{release.full}</time> · {words.newest}
              </p>
              <Command
                command={
                  release.kind === 'UI'
                    ? `npm update @hamur/ui-${framework[0].id}`
                    : 'bunx hamur upgrade'
                }
                label="Update command"
              />
              <div
                className="u-prose"
                lang={english}
                dangerouslySetInnerHTML={{ __html: release.lead }}
              />
              <Breaking words={words} lines={release.breaking} english={english} />
              <details className="u-details" open={release.breaking.length === 0}>
                <summary>{words.rest.replace('{version}', release.version)}</summary>
                <Rest words={words} release={release} english={english} />
              </details>
            </article>
          ))}
        </div>
        <h2 className="u-h2">{words.earlier}</h2>
        {releases
          .filter((release) => !release.latest)
          .map((release) => (
            <details
              key={release.id}
              id={release.id}
              className="cl-row"
              data-release
              hidden={!fits(show, release)}
              open={open.includes(release.id)}
              onToggle={(event) => {
                const now = event.currentTarget.open
                setOpen((ids) =>
                  now === ids.includes(release.id)
                    ? ids
                    : now
                      ? [...ids, release.id]
                      : ids.filter((id) => id !== release.id),
                )
              }}
            >
              <summary>
                <h3>
                  {release.kind} {release.version}
                </h3>
                <time dateTime={release.date}>{release.shown}</time>
                <span
                  className="cl-line"
                  lang={english}
                  dangerouslySetInnerHTML={{ __html: release.line }}
                />
                {release.breaking.length > 0 && (
                  <b className="cl-badge">
                    {words.breaking} {release.breaking.length}
                  </b>
                )}
              </summary>
              <div className="cl-body">
                {release.lead && (
                  <div
                    className="u-prose"
                    lang={english}
                    dangerouslySetInnerHTML={{ __html: release.lead }}
                  />
                )}
                <Breaking words={words} lines={release.breaking} english={english} deep />
                <Rest words={words} release={release} english={english} deep />
              </div>
            </details>
          ))}
        <p className="cl-end" dangerouslySetInnerHTML={{ __html: older }} />
        <span role="status" className="sr">
          {copied ? 'Code copied' : ''}
        </span>
      </div>
    </Shell>
  )
}

interface PartProps {
  words: Words
  english?: string
  /** Under a release that is itself a third-level heading. */
  deep?: boolean
}

function Breaking({ words, lines, english, deep }: PartProps & { lines: ReceiptLine[] }) {
  if (lines.length === 0) return null
  return (
    <section className="u-prose cl-breaking">
      <Group title="Breaking Changes" lines={lines} words={words} english={english} deep={deep} />
    </section>
  )
}

function Rest({ words, release, english, deep }: PartProps & { release: ShownRelease }) {
  const Title = deep ? 'h4' : 'h3'
  return (
    <>
      {release.notes.map(({ title, html }) => (
        <section key={title} lang={english}>
          <Title>{title}</Title>
          <div className="u-prose" dangerouslySetInnerHTML={{ __html: html }} />
        </section>
      ))}
      {release.groups.map(({ title, lines }) => (
        <section key={title} className="u-prose">
          <Group title={title} lines={lines} words={words} english={english} deep={deep} />
        </section>
      ))}
    </>
  )
}

function Group({
  title,
  lines,
  words,
  english,
  deep,
}: PartProps & { title: ReceiptGroup; lines: ReceiptLine[] }) {
  const Title = deep ? 'h4' : 'h3'
  return (
    <>
      <Title>{words.groups[title] ?? title}</Title>
      <ul>
        {lines.map(({ html, ref }, i) => (
          <li key={i}>
            <span lang={english} dangerouslySetInnerHTML={{ __html: html }} />
            {ref && (
              <>
                {' '}
                <a href={ref.url} rel="noreferrer">
                  {ref.label}
                </a>
              </>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
