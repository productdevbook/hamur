/**
 * `/` (the Home board of 2026-11-05) in the docs shell (`DocsLayout`): the hero with the install
 * line; the preview, four registered examples mounted live in the framework of its tabs; one core
 * and five adapters with each one's tests and runtime; the components by group; the principles.
 * The numbers come from `scripts/ui/reports/` (the loader runs at build time) and the installed runtimes.
 */
import { Button } from '@hamur/ui-react/button'
import { Tabs } from '@hamur/ui-react/tabs'
import { useEffect, useRef, useState } from 'react'
import { useLoaderData, useNavigate } from 'react-router'
import sponsorsData from '../../../../scripts/ui/reports/sponsors.json'
import { loadExample, readExample } from '../../../ui-showcase/src/example-files'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { frameworks } from '../../../ui-showcase/src/site'
import {
  CiSponsor,
  DocsLayout,
  SERVER_URL,
  useFrameworkParam,
  type TocItem,
} from '../components/DocsLayout'
import { loadHistory, nf, type Fw } from '../lib/data'
import { groups, pages } from '../lib/pages'
import { setPlayFor } from '../lib/play'
import { runtimeVersion } from '../lib/runtimes'
import { hrefOf } from '../lib/sections'
import { reloadIfStale } from '../lib/stale'
import { hasWebExample, isWeb, mountWeb, webFramework, type DocsFramework } from '../lib/web'
import '../lib/home.css'

const DESCRIPTION =
  'Unstyled, accessible components for React, Vue, Svelte, Solid, Angular and Web Components, with the behavior written once outside any framework.'
export const meta = () => [
  { title: 'hamur · Unstyled UI for every framework' },
  { name: 'description', content: DESCRIPTION },
]

/** Only what the page shows: the tests passing per framework at the latest run. */
export async function loader() {
  const history = await loadHistory()
  const latest = history.points.at(-1)!
  return {
    stars: await starsOf(GITHUB_URL),
    tests: Object.fromEntries(
      frameworks.map((f) => [f.id, latest.tests[f.id as Fw]?.passed ?? null]),
    ) as Record<string, number | null>,
  }
}

/** The repository's star count, or null when GitHub does not answer (offline build, rate limit). */
async function starsOf(repoUrl: string): Promise<number | null> {
  try {
    const api = repoUrl.replace('https://github.com/', 'https://api.github.com/repos/')
    const res = await fetch(api, { headers: { accept: 'application/vnd.github+json' } })
    if (!res.ok) return null
    const { stargazers_count: count } = (await res.json()) as { stargazers_count?: number }
    return typeof count === 'number' ? count : null
  } catch {
    return null
  }
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven']
const word = (n: number) => WORDS[n] ?? String(n)
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)

/** The package as the page writes it. */
const pkg = (fw: { id: string }) => `@hamur/ui-${fw.id}`

/** The components that have a web example, of all the pages: Web ships them wave by wave. */
const webCount = pages.filter((p) => hasWebExample(p.file)).length
const adapterCount = frameworks.length + 1

const TOC: TocItem[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'frameworks', label: `One core, ${word(adapterCount)} adapters` },
  { id: 'components', label: 'Components' },
  { id: 'principles', label: 'Principles' },
  { id: 'server', label: 'hamur server' },
  { id: 'sponsors', label: 'Sponsors' },
]

export default function Home() {
  const d = useLoaderData<typeof loader>()
  const [fw, setFramework] = useFrameworkParam()
  const navigate = useNavigate()
  // Links from the showcase's first site (`/?framework=vue&component=dialog`) open the docs.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    if (window.location.pathname !== '/' || !params.has('component')) return
    void navigate(`/docs${window.location.search}`, { replace: true })
  }, [navigate])
  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={TOC}>
      <Hero fw={fw} stars={d.stars} />
      <Preview fw={fw} setFramework={setFramework} />
      <Adapters fw={fw} tests={d.tests} />
      <Components fw={fw} />
      <Principles />
      <Server />
      <SponsorTheLaunch />
    </DocsLayout>
  )
}

function Hero({ fw, stars }: { fw: DocsFramework; stars: number | null }) {
  const [copied, setCopied] = useState(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const command = `npm i ${pkg(fw)}`
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(command)
      setCopied(true)
      clearTimeout(timer.current)
      timer.current = setTimeout(() => setCopied(false), 1500)
    } catch {
      // Blocked by the browser: the command stays on the page to select.
    }
  }
  return (
    <section id="overview" aria-labelledby="hp-title">
      <p className="u-row u-eyebrow">
        <span>Headless</span>
        <span aria-hidden="true">·</span>
        <span>Accessible</span>
        <span aria-hidden="true">·</span>
        <b>{cap(word(frameworks.length))} frameworks and the Web</b>
      </p>
      <h1 id="hp-title" className="hp-h1">
        Unstyled UI components for every framework.
      </h1>
      <p className="hp-lead">
        Accessible parts with one shared core underneath. Use them in{' '}
        {frameworks
          .map((f) => f.label)
          .concat('Web Components')
          .join(', ')
          .replace(/, ([^,]+)$/, ' or $1')}
        , and style them however you like.
      </p>
      <div className="u-row u-actions">
        <a href={`/components?framework=${fw.id}`} className="u-btn" data-variant="primary">
          Get started
        </a>
        <GitHubStars stars={stars} />
        <div className="u-row u-install hp-install">
          <code>{command}</code>
          <Button className="u-btn" data-variant="ghost" onClick={() => void copy()}>
            {copied ? 'Copied' : 'Copy'}
            <span className="sr"> install command</span>
          </Button>
          <span role="status" className="sr">
            {copied ? 'Install command copied' : ''}
          </span>
        </div>
      </div>
    </section>
  )
}

/**
 * "Star on GitHub" with the count beside it. The count is the build's, refreshed in the browser
 * when GitHub answers, so a page built days ago still shows today's number.
 */
function GitHubStars({ stars: built }: { stars: number | null }) {
  const [stars, setStars] = useState(built)
  useEffect(() => {
    let live = true
    void starsOf(GITHUB_URL).then((n) => live && n != null && setStars(n))
    return () => {
      live = false
    }
  }, [])
  return (
    <a href={GITHUB_URL} className="u-row hp-gh" rel="noreferrer">
      <span className="u-row hp-gh-label">
        {GITHUB_ICON}
        Star
      </span>
      {stars != null && (
        <span className="u-row hp-gh-count">
          {STAR_ICON}
          {nf(stars)}
        </span>
      )}
      <span className="sr"> on GitHub</span>
    </a>
  )
}

const GITHUB_ICON = (
  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5z"
      fill="currentColor"
    />
  </svg>
)
const STAR_ICON = (
  <svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
    <path
      d="m12 2.8 2.84 5.76 6.36.92-4.6 4.48 1.08 6.33L12 17.3l-5.68 2.99 1.08-6.33-4.6-4.48 6.36-.92z"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinejoin="round"
    />
  </svg>
)

/** The preview's examples: registered showcase examples, mounted in the selected framework. */
const DEMOS = [
  { label: 'Switch', file: 'Switch' },
  { label: 'Slider', file: 'Slider' },
  { label: 'Tabs', file: 'Tabs' },
  { label: 'Dialog', file: 'Dialog' },
]

function Preview({ fw, setFramework }: { fw: DocsFramework; setFramework: (id: string) => void }) {
  const hosts = useRef<(HTMLDivElement | null)[]>([])
  const [ms, setMs] = useState<number | null>(null)

  useEffect(() => {
    const boxes = hosts.current.slice(0, DEMOS.length)
    const cleanups: (() => void)[] = []
    let live = true
    setMs(null)
    const start = performance.now()
    const run = async () => {
      if (isWeb(fw)) {
        const sources = await Promise.all(DEMOS.map((demo) => readExample(fw, demo.file)))
        for (const [i, html] of sources.entries()) {
          const box = boxes[i]
          if (!live || !box) return
          const target = document.createElement('div')
          target.className = 'hp-host'
          box.replaceChildren(target)
          cleanups.push(await mountWeb(target, html))
        }
        return
      }
      // A docs page may have left its playground props for this framework.
      setPlayFor(fw.id as Fw, {})
      const [{ mounters }, ...loaded] = await Promise.all([
        import('../../../ui-showcase/src/mount'),
        ...DEMOS.map((demo) => loadExample(fw, demo.file)),
      ])
      for (const [i, Component] of loaded.entries()) {
        const box = boxes[i]
        if (!live || !box) return
        const target = document.createElement('div')
        target.className = 'hp-host'
        box.replaceChildren(target)
        const cleanup = await mounters[fw.id](target, Component)
        cleanups.push(cleanup)
      }
    }
    void run()
      .then(() => live && setMs(Math.round(performance.now() - start)))
      .catch((error) => reloadIfStale(error) || console.error(error))
    return () => {
      live = false
      // Unmount after React's commit: a React example's root cannot unmount synchronously while
      // this tree is still committing.
      const stop = cleanups.splice(0)
      setTimeout(() => stop.forEach((c) => c()), 0)
      for (const box of boxes) box?.replaceChildren()
    }
  }, [fw])

  return (
    <section aria-label="Live preview" className="u-card u-mt hp-preview">
      <Tabs.Root value={fw.id} onValueChange={(v) => v !== fw.id && setFramework(String(v))}>
        <Tabs.List className="u-tabs" aria-label="Framework">
          {[...frameworks, webFramework].map((f) => (
            <Tabs.Tab key={f.id} value={f.id} className="u-row u-tab">
              <span className="ds-dot" style={{ background: f.color }} aria-hidden="true" />
              {f.label}
            </Tabs.Tab>
          ))}
          <Tabs.Indicator className="u-tabs-indicator" />
        </Tabs.List>
        <Tabs.Panel
          value={fw.id}
          className="u-stage hp-stage"
          aria-label={`Examples in ${fw.label}`}
        >
          <div className="hp-cards">
            {DEMOS.map((demo, i) => (
              <div key={demo.file} className="hp-card">
                <div className="u-meta">{demo.label}</div>
                <div
                  className="u-row hp-card-body"
                  ref={(el) => {
                    hosts.current[i] = el
                  }}
                />
              </div>
            ))}
          </div>
          <p role="status" className="u-row u-rendered">
            <span aria-hidden="true" className="ds-live" />
            <span>
              Rendered by{' '}
              <b>{isWeb(fw) ? 'Web Components' : `${fw.label} ${runtimeVersion[fw.id]}`}</b>
              {ms != null && ` · mounted in ${ms} ms`}
            </span>
          </p>
        </Tabs.Panel>
      </Tabs.Root>
    </section>
  )
}

function Adapters({ fw, tests }: { fw: DocsFramework; tests: Record<string, number | null> }) {
  return (
    <section aria-labelledby="frameworks">
      <h2 id="frameworks" className="u-h2">
        One core, {word(adapterCount)} adapters
      </h2>
      <p className="u-p">
        The behavior lives in a framework-agnostic core. Each adapter is a thin layer in the
        framework&apos;s own idiom.
      </p>
      <ul className="u-list u-card hp-adapters">
        {frameworks.map((f) => (
          <li key={f.id}>
            <a
              href={`/components?framework=${f.id}`}
              className="hp-adapter"
              data-current={f.id === fw.id || undefined}
            >
              <span className="u-row hp-adapter-name">
                <span className="ds-dot" style={{ background: f.color }} aria-hidden="true" />
                {f.label}
              </span>
              <code>{pkg(f)}</code>
              <span className="hp-adapter-meta">
                {tests[f.id] == null ? 'Not measured yet' : `${nf(tests[f.id]!)} tests`} · {f.label}{' '}
                {runtimeVersion[f.id]}
              </span>
            </a>
          </li>
        ))}
        <li>
          <a
            href={`/components?framework=${webFramework.id}`}
            className="hp-adapter"
            data-current={isWeb(fw) || undefined}
          >
            <span className="u-row hp-adapter-name">
              <span
                className="ds-dot"
                style={{ background: webFramework.color }}
                aria-hidden="true"
              />
              Web Components
            </span>
            <code>{pkg(webFramework)}</code>
            <span className="hp-adapter-meta">
              {webCount} of {pages.length} components so far
            </span>
          </a>
        </li>
      </ul>
      <p className="u-more">
        <a href="/compare">Compare them side by side</a>
      </p>
    </section>
  )
}

function Components({ fw }: { fw: DocsFramework }) {
  return (
    <section aria-labelledby="components">
      <h2 id="components" className="u-h2">
        Components
      </h2>
      <p className="u-p">{pages.length} components, grouped by what they do.</p>
      <div className="hp-groups">
        {groups.map((g) => (
          <div key={g.name}>
            <h3>{g.name}</h3>
            <ul className="u-list">
              {g.pages.map((p) => (
                <li key={p.id}>
                  <a href={hrefOf(fw.id, p.id)}>{p.label}</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

const PRINCIPLES: [string, string][] = [
  [
    'Accessible by default',
    'Focus, keyboard and ARIA are handled for you, the same way in every framework.',
  ],
  [
    'No styles to undo',
    'Parts ship without CSS. Style them with data attributes, CSS variables or Tailwind.',
  ],
  [
    'Tested against the source',
    'The same behavior tests run on every adapter, and each page shows its own numbers.',
  ],
]

function Principles() {
  return (
    <section aria-labelledby="principles">
      <h2 id="principles" className="u-h2">
        Principles
      </h2>
      <dl className="u-defs">
        {PRINCIPLES.map(([title, text]) => (
          <div key={title}>
            <dt>{title}</dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}

interface Sponsor {
  login: string
  name: string
  avatar: string
  url: string
}
const { sponsors, page: SPONSOR_PAGE } = sponsorsData as { sponsors: Sponsor[]; page: string }

/** Before 1.0: who backs it, and how to join them or give feedback. */
function Server() {
  return (
    <section aria-labelledby="server">
      <h2 id="server" className="u-h2">
        hamur server
      </h2>
      <p className="u-p">
        The full-stack side of hamur: a web framework for Bun with zero runtime dependencies and one
        core for React, Vue, Preact, Svelte, Solid and plain HTML. File routes, data loading, server
        handlers and deploys to Bun, Node, Cloudflare Workers and static hosts.
      </p>
      <div className="u-row u-actions">
        <a href={SERVER_URL} className="u-btn" data-variant="primary">
          Read the server docs
        </a>
      </div>
    </section>
  )
}

function SponsorTheLaunch() {
  return (
    <section aria-labelledby="sponsors" className="hp-sponsor">
      <h2 id="sponsors" className="u-h2">
        Sponsor the launch
      </h2>
      <p className="u-p">
        Built by one person, on and off, for a long time. The core now works in all{' '}
        {word(frameworks.length)} frameworks, and in the browser as Web Components for {webCount} of{' '}
        {pages.length} components; sponsorship is what turns this into full-time work and gets it to
        1.0 sooner, independent of any company.
      </p>
      {sponsors.length > 0 && (
        <ul className="u-list hp-sponsors" aria-label="Sponsors">
          {sponsors.map((s) => (
            <li key={s.login}>
              <a href={s.url} rel="noreferrer" className="u-row hp-sponsor-card">
                <img
                  src={`${s.avatar}${s.avatar.includes('?') ? '&' : '?'}s=64`}
                  alt=""
                  width="32"
                  height="32"
                  loading="lazy"
                />
                <span>{s.name}</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      <div className="u-row u-actions">
        <a href={SPONSOR_PAGE} className="u-btn" data-variant="primary" rel="noreferrer">
          Become a sponsor
        </a>
        <a href={`${GITHUB_URL}/issues`} className="u-btn" data-size="lg" rel="noreferrer">
          Share feedback
        </a>
      </div>
      <div className="hp-ci">
        <CiSponsor id="hp-ci-title" />
      </div>
    </section>
  )
}
