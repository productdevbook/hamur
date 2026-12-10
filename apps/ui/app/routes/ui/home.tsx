/**
 * `/ui`: the styled layer's landing, in the style of the docs Home (`routes/home.tsx`) and on its
 * classes (`hp-`): the hero with the CLI line, a preview of four `app/ui-examples` mounted live in
 * the framework of its tabs, the registry in numbers and per framework, the components by group
 * as `/ui/components` orders them, how to install, and the guides. Every number comes from
 * `packages/ui/registry.ts` (the loader runs at build time); a new item appears with no change here.
 */
import { Button } from '@hamur/ui-react/button'
import { Tabs } from '@hamur/ui-react/tabs'
import { useCallback, useRef, useState } from 'react'
import { useLoaderData, type LoaderFunctionArgs } from 'react-router'
import { frameworks, type FrameworkInfo } from '../../../../ui-showcase/src/site'
import { DocsLayout, type TocItem } from '../../components/DocsLayout'
import { PageToasts, useCopyText } from '../../components/LivePreview'
import { UiMount } from '../../components/UiExample'
import { Command, addCommand } from '../../components/UiLayout'
import { byBoardOrder } from '../../lib/live'
import { runtimeVersion } from '../../lib/runtimes'
import { DOCS_ONLY, POINTERS, UI_GROUPS, soonOf, titleOf } from '../../lib/ui-plan'
import { useUiFramework } from '../../lib/ui-framework'
import { proofTools, themePresets, uiItems } from '../../lib/ui-registry.server'
import '../../lib/home.css'
import '../../lib/component-page.css'
import '../../lib/ui-pages.css'
import '../../lib/ui-tailwind.css'

export async function loader({ request }: LoaderFunctionArgs) {
  // The dev server's registry names its own origin; a build names the deploy origin.
  const origin = import.meta.env.DEV ? new URL(request.url).origin : __UI_ORIGIN__
  return {
    origin,
    items: uiItems(),
    themes: themePresets(origin).length,
    tools: proofTools(),
  }
}

export const meta = () => [
  { title: 'UI · hamur · Styled components for every framework' },
  {
    name: 'description',
    content:
      'Styled components you copy into your app, on the same headless parts in React, Vue, Svelte, Solid and Angular.',
  },
  { name: 'robots', content: 'noindex' },
]

type Data = Awaited<ReturnType<typeof loader>>

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven']
const word = (n: number) => WORDS[n] ?? String(n)
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
/** Where a framework's items are under `/r/`: SvelteKit installs shadcn-svelte's. */
const dirOf = (fw: string) => (fw === 'svelte' ? 'shadcn-svelte' : fw)
const BOARD = byBoardOrder(frameworks)

const TOC: TocItem[] = [
  { id: 'overview', label: 'Overview' },
  { id: 'registry', label: `One registry, ${word(frameworks.length)} frameworks` },
  { id: 'components', label: 'Components' },
  { id: 'install', label: 'Install' },
  { id: 'guides', label: 'Guides' },
]

export default function UiHome() {
  const d = useLoaderData<typeof loader>()
  const [fw, setFramework] = useUiFramework()
  return (
    <PageToasts>
      <DocsLayout framework={fw} onFrameworkChange={setFramework} toc={TOC} counterpart="/">
        <div className="ui-home" data-fw={fw.id}>
          <Hero fw={fw} d={d} />
          <Preview fw={fw} setFramework={setFramework} />
          <Registry fw={fw} d={d} />
          <Components fw={fw} d={d} />
          <Install fw={fw} d={d} />
          <Guides />
        </div>
      </DocsLayout>
    </PageToasts>
  )
}

function Hero({ fw, d }: { fw: FrameworkInfo; d: Data }) {
  const copy = useCopyText()
  const command = addCommand(fw.id, `${d.origin}/r/${dirOf(fw.id)}/button.json`, d.tools)
  return (
    <section id="overview" aria-labelledby="ui-title">
      <p className="u-row u-eyebrow">
        <span>UI</span>
        <span aria-hidden="true">·</span>
        <span>Styled</span>
        <span aria-hidden="true">·</span>
        <b>{cap(word(frameworks.length))} frameworks</b>
      </p>
      <h1 id="ui-title" className="hp-h1">
        Styled components you copy into your app.
      </h1>
      <p className="hp-lead">
        The headless parts with Tailwind CSS classes and the theme&apos;s tokens, added by the
        shadcn CLI in{' '}
        {BOARD.map((f) => f.label)
          .join(', ')
          .replace(/, ([^,]+)$/, ' or $1')}
        . The files are yours to change; the behavior stays in npm.
      </p>
      <div className="u-row u-actions">
        <a href="/ui/installation" className="u-btn" data-variant="primary">
          Get started
        </a>
        <div className="u-row u-install hp-install" data-ui-hero-command="">
          <code>{command}</code>
          <Button
            className="u-btn"
            data-variant="ghost"
            onClick={() => void copy(command, 'Command copied')}
          >
            Copy<span className="sr"> add command</span>
          </Button>
        </div>
      </div>
    </section>
  )
}

/** The preview's examples: `app/ui-examples/<framework>/<id>`, each in every framework. */
const DEMOS = [
  { label: 'Button', id: 'button-variants' },
  { label: 'Switch', id: 'switch' },
  { label: 'Tabs', id: 'tabs' },
  { label: 'Dialog', id: 'dialog' },
]

function Preview({ fw, setFramework }: { fw: FrameworkInfo; setFramework: (id: string) => void }) {
  // Measured from the render that starts the framework's mounts to the last one's.
  const timing = useRef({ fw: '', start: 0, left: 0 })
  if (timing.current.fw !== fw.id) {
    timing.current = { fw: fw.id, start: performance.now(), left: DEMOS.length }
  }
  const [measured, setMeasured] = useState<{ fw: string; ms: number } | null>(null)
  const mounted = useCallback(() => {
    const t = timing.current
    t.left -= 1
    if (t.left === 0) setMeasured({ fw: t.fw, ms: Math.round(performance.now() - t.start) })
  }, [])
  const ms = measured?.fw === fw.id ? measured.ms : null
  return (
    <section aria-label="Live preview" className="u-card u-mt hp-preview">
      <Tabs.Root value={fw.id} onValueChange={(v) => v !== fw.id && setFramework(String(v))}>
        <Tabs.List className="u-tabs" aria-label="Framework">
          {BOARD.map((f) => (
            <Tabs.Tab key={f.id} value={f.id} className="u-row u-tab" data-framework={f.id}>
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
          data-ui-landing-stage=""
        >
          <div className="hp-cards">
            {DEMOS.map((demo) => (
              <div key={demo.id} className="hp-card" data-ui-landing-demo={demo.id}>
                <div className="u-meta">
                  <a href={`/ui/components/${demo.id.replace(/-variants$/, '')}`}>{demo.label}</a>
                </div>
                <div className="u-row hp-card-body ui-surface">
                  <UiMount key={fw.id} fw={fw} id={demo.id} onMounted={mounted} />
                </div>
              </div>
            ))}
          </div>
          <p role="status" className="u-row u-rendered">
            <span aria-hidden="true" className="ds-live" />
            <span>
              Rendered by{' '}
              <b>
                {fw.label} {runtimeVersion[fw.id]}
              </b>
              {ms != null && ` · mounted in ${ms} ms`}
            </span>
          </p>
        </Tabs.Panel>
      </Tabs.Root>
    </section>
  )
}

function Registry({ fw, d }: { fw: FrameworkInfo; d: Data }) {
  const built = new Set(d.items.map((item) => item.name))
  const stats: [number, string][] = [
    [d.items.length, 'components built'],
    [soonOf(built).length, 'coming soon'],
    [frameworks.length, 'frameworks'],
    [d.themes, 'theme presets'],
  ]
  return (
    <section aria-labelledby="registry">
      <h2 id="registry" className="u-h2">
        One registry, {word(frameworks.length)} frameworks
      </h2>
      <p className="u-p">
        Every item is built for each framework from one list, and served as a registry item the CLI
        reads.
      </p>
      <dl className="u-card ui-stats" data-ui-stats="">
        {stats.map(([n, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{n}</dd>
          </div>
        ))}
      </dl>
      <ul className="u-list u-card u-mt hp-adapters">
        {BOARD.map((f) => {
          const ready = d.items.filter((item) => item.ready.includes(f.id)).length
          return (
            <li key={f.id}>
              <a
                href={`/ui/components?framework=${f.id}`}
                className="hp-adapter"
                data-current={f.id === fw.id || undefined}
                data-ui-landing-framework={f.id}
              >
                <span className="u-row hp-adapter-name">
                  <span className="ds-dot" style={{ background: f.color }} aria-hidden="true" />
                  {f.label}
                </span>
                <code>{f.id === 'svelte' ? 'shadcn-svelte' : 'shadcn'}</code>
                <span className="hp-adapter-meta">
                  {ready} components · {f.label} {runtimeVersion[f.id]}
                </span>
              </a>
            </li>
          )
        })}
      </ul>
    </section>
  )
}

function Components({ fw, d }: { fw: FrameworkInfo; d: Data }) {
  const byName = new Map(d.items.map((item) => [item.name, item]))
  const planned = new Set(UI_GROUPS.flatMap((g) => g.items))
  const more = d.items.filter((item) => !planned.has(item.name)).map((item) => item.name)
  const groups = [...UI_GROUPS, ...(more.length ? [{ name: 'More', items: more }] : [])]
  return (
    <section aria-labelledby="components">
      <h2 id="components" className="u-h2">
        Components
      </h2>
      <p className="u-p">
        {d.items.length} components, grouped as <a href="/ui/components">Components</a> lists them.
        The rest are coming soon.
      </p>
      <div className="hp-groups">
        {groups.map((g) => (
          <div key={g.name}>
            <h3>{g.name}</h3>
            <ul className="u-list">
              {g.items.map((name) => {
                const item = byName.get(name)
                const target = POINTERS[name]
                return (
                  <li key={name}>
                    {!item && target ? (
                      <a href={`/ui/components/${name}`} data-ui-pointer={name}>
                        {titleOf(name)}{' '}
                        <span className="u-meta">
                          (see {byName.get(target)?.title ?? titleOf(target)})
                        </span>
                      </a>
                    ) : !item && DOCS_ONLY.has(name) ? (
                      <a href={`/ui/components/${name}`} data-ui-docs-only={name}>
                        {titleOf(name)} <span className="u-meta">(docs page)</span>
                      </a>
                    ) : item ? (
                      <a
                        href={`/ui/components/${name}`}
                        data-ui-item={name}
                        data-ready={item.ready.includes(fw.id) || undefined}
                      >
                        {item.title}
                      </a>
                    ) : (
                      <span className="ui-home-soon" data-ui-soon={name}>
                        {titleOf(name)}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </div>
    </section>
  )
}

function Install({ fw, d }: { fw: FrameworkInfo; d: Data }) {
  const dir = dirOf(fw.id)
  return (
    <section aria-labelledby="install">
      <h2 id="install" className="u-h2">
        Install
      </h2>
      <p className="u-p">
        In an app set up for the {fw.id === 'svelte' ? 'shadcn-svelte' : 'shadcn'} CLI (
        <a href="/ui/installation">Installation</a>), add the theme, then any component by its URL (
        <a href="/ui/cli">CLI</a>):
      </p>
      <Command command={addCommand(fw.id, `${d.origin}/r/${dir}/theme-neutral.json`, d.tools)} />
      <div className="u-mt">
        <Command command={addCommand(fw.id, `${d.origin}/r/${dir}/dialog.json`, d.tools)} />
      </div>
      <p className="u-note">Dialog pulls Button and the cn helper by their URLs.</p>
    </section>
  )
}

const GUIDES: [string, string, string][] = [
  ['/ui/introduction', 'Introduction', 'What you copy, what stays in npm, and the credit.'],
  ['/ui/installation', 'Installation', 'Set up an app the way the registry’s proof does.'],
  ['/ui/theming', 'Theming', 'The tokens every component reads, light and dark.'],
  ['/ui/themes', 'Themes', 'Pick a preset, edit its tokens and export the CSS.'],
]

function Guides() {
  return (
    <section aria-labelledby="guides">
      <h2 id="guides" className="u-h2">
        Guides
      </h2>
      <dl className="u-defs">
        {GUIDES.map(([href, title, text]) => (
          <div key={href}>
            <dt>
              <a href={href}>{title}</a>
            </dt>
            <dd>{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
