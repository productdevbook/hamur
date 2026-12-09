/**
 * `/docs/:component` (the Main3 board of 2026-11-05, BN-334) in the docs shell (`DocsLayout`): one
 * component in the framework of `?framework=`. The board is Dialog's page; this is the template for
 * every page of `app/lib/pages.ts`, and it names no part and no prop.
 *
 * Top to bottom: the eyebrow (group · framework), the title with its actions (Copy page, View as
 * Markdown, Open on GitHub, previous and next), its line, Compare; the preview; the status card;
 * Installation; Anatomy; Examples; API reference; Keyboard and accessibility; previous and next.
 * The rail lists the sections, each example and each part.
 */
import { Button } from '@hamur/ui-react/button'
import { useEffect, useMemo, type ReactNode } from 'react'
import { data as routeData, useLoaderData, useNavigate } from 'react-router'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { forCopy, frameworks } from '../../../ui-showcase/src/site'
import { isWeb, type DocsFramework } from '../lib/web'
import { ApiReference } from '../components/ApiTables'
import {
  DocsLayout,
  useFrameworkParam,
  type RailLink,
  type TocItem,
} from '../components/DocsLayout'
import { useDocsFramework } from '../components/links'
import { Code, ExampleBlock, PageToasts, Preview, useCopyText } from '../components/LivePreview'
import { PageActions, PageTitle } from '../components/PageActions'
import { ScrollBox } from '../components/ScrollBox'
import { CrossLink, UI_ON } from '../components/Sections'
import { StatusCard } from '../components/StatusCard'
import { isComparable } from '../lib/comparable'
import { pageMarkdown } from '../lib/export'
import { NAMED_SCOPE, anatomyCode, markupLang, named } from '../lib/live'
import { blocksOf, inline, listOf, plain } from '../lib/md'
import { ctxOf, loadPage, redirectOf, type PageData } from '../lib/model'
import { pageOf } from '../lib/pages'
import { styledOf } from '../lib/ui-plan'
import {
  a11yRows,
  exampleTabs,
  examplesProse,
  hrefOf,
  introLine,
  keyRows,
  neighbours,
  proseHtml,
  type Ctx,
} from '../lib/sections'
import { shownSource } from '../lib/source'
import '../lib/component-page.css'
import type { Route } from './+types/docs'

/** A showcase entry that is not a component of its own (`filterable-menu`) moves to its page. */
interface Redirect {
  redirect: string
  hash: string
}

/** A page, and where the /ui section is built, the styled item for it (`dialog`), or null. */
type DocsPageData = PageData & { ui?: string | null }

export async function loader({ params }: Route.LoaderArgs): Promise<DocsPageData | Redirect> {
  const to = await redirectOf(params.component)
  if (to) return { redirect: to, hash: `#ex-${params.component}` }
  const page = await loadPage(params.component)
  if (!page) throw routeData('No such component', { status: 404 })
  if (UI_ON) {
    const { uiItems } = await import('../lib/ui-registry.server')
    const names = uiItems().map((item) => item.name)
    return { ...page, ui: styledOf(page.id, names) }
  }
  return page
}

export const meta = ({ loaderData: data }: Route.MetaArgs) => {
  if (data && 'redirect' in data)
    return [{ title: 'Moved · hamur' }, { name: 'robots', content: 'noindex' }]
  const label = pageOf(data?.id ?? '')?.label ?? 'Component'
  return [
    { title: `${label} · hamur` },
    { name: 'description', content: plain(data?.content?.sections.get('Intro') ?? '') },
  ]
}

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven']
const word = (n: number) => WORDS[n] ?? String(n)

/** Where each framework's package lives in the repository. */
const PACKAGE_DIR = (fw: string) => `ui-${fw}`

/** The component's source in a framework's package, on GitHub (the rail's View source). */
const sourceUrl = (fw: string, id: string) =>
  `${GITHUB_URL}/tree/HEAD/packages/${PACKAGE_DIR(fw)}/src/${id}`

export default function DocsPage() {
  const data = useLoaderData<typeof loader>()
  return <PageToasts>{'redirect' in data ? <Moved to={data} /> : <Docs page={data} />}</PageToasts>
}

/** The redirect page: client side, keeping `?framework=`; a link without script. */
function Moved({ to }: { to: Redirect }) {
  const navigate = useNavigate()
  const [fw, setFramework] = useFrameworkParam()
  const href = `/docs/${to.redirect}/${to.hash}`
  useEffect(() => {
    void navigate(`/docs/${to.redirect}${window.location.search}${to.hash}`, { replace: true })
  }, [to, navigate])
  return (
    <DocsLayout framework={fw} onFrameworkChange={setFramework}>
      <p className="u-p">
        This example is on <a href={href}>{pageOf(to.redirect)?.label ?? to.redirect}</a>&apos;s
        page.
      </p>
    </DocsLayout>
  )
}

function Docs({ page }: { page: DocsPageData }) {
  const comp = pageOf(page.id)!
  const [fw, setFramework] = useDocsFramework(comp.file)
  const web = isWeb(fw)
  // Web has no data of its own (the API reports are the five frameworks'): its page reads React's.
  const ctx: Ctx = useMemo(() => ctxOf(page, comp, web ? frameworks[0] : fw), [page, comp, fw, web])
  const raw = page.source[fw.id] ?? ''
  const tabs = useMemo(() => (web ? [] : exampleTabs(ctx, page.extras)), [ctx, page.extras, web])
  const parts = page.data?.parts ?? []
  const coming = page.content?.sections.get('Coming from @base-ui/react')

  const toc: TocItem[] = [
    { id: 'installation', label: 'Installation' },
    ...(web ? [] : [{ id: 'anatomy', label: 'Anatomy' }]),
    { id: 'examples', label: 'Examples' },
    ...tabs.map((t): TocItem => ({ id: `ex-${t.key}`, label: t.title, depth: 1 })),
    { id: 'api', label: 'API reference' },
    ...parts.map((p): TocItem => ({ id: `api-${p.name}`, label: p.name, depth: 1 })),
    { id: 'keyboard', label: 'Keyboard and accessibility' },
    ...(coming ? [{ id: 'coming', label: 'Coming from @base-ui/react' }] : []),
  ]
  const links: RailLink[] = [
    ...(page.content
      ? [
          {
            href: `${GITHUB_URL}/blob/HEAD/apps/ui-showcase/src/content/${page.id}.md`,
            label: 'Edit this page',
            icon: 'edit' as const,
          },
        ]
      : []),
    { href: sourceUrl(fw.id, page.id), label: 'View source', icon: 'code' },
    { href: `${GITHUB_URL}/issues/new`, label: 'Report an issue', icon: 'issue' },
    // The styled component's page, where the /ui section is built (lib/ui-gate.ts).
    ...(UI_ON && page.ui
      ? [{ href: `/ui/components/${page.ui}`, label: 'Styled version', icon: 'link' as const }]
      : []),
  ]

  const styled = UI_ON && page.ui ? `/ui/components/${page.ui}` : null
  return (
    <DocsLayout
      framework={fw}
      onFrameworkChange={setFramework}
      page={comp}
      counterpart={styled}
      toc={toc}
      links={links}
    >
      <div className="cp-page" data-component={page.id} data-fw={fw.id}>
        <Head ctx={ctx} fw={fw} page={page} raw={raw} styled={styled} />
        <Preview ctx={ctx} fw={fw} raw={raw} onFramework={setFramework} />
        {!web && <StatusCard ctx={ctx} />}
        <Installation ctx={ctx} fw={fw} />
        {!web && <Anatomy ctx={ctx} />}
        <section aria-labelledby="examples">
          <h2 id="examples" className="u-h2">
            Examples
          </h2>
          {tabs.length ? (
            tabs.map((t) => (
              <div key={t.key}>
                <h3 id={`ex-${t.key}`} className="cp-h3">
                  {t.title}
                </h3>
                <p className="u-p" dangerouslySetInnerHTML={{ __html: named(inline(t.how)) }} />
                <ExampleBlock ctx={ctx} tab={t} />
              </div>
            ))
          ) : (
            <p
              className="u-p"
              dangerouslySetInnerHTML={{ __html: named(inline(examplesProse(ctx))) }}
            />
          )}
        </section>
        <ApiReference ctx={ctx} note={web ? <WebNames /> : undefined} />
        <Keyboard ctx={ctx} />
        {coming && <ComingFrom section={coming} />}
        <Pagination ctx={ctx} />
      </div>
    </DocsLayout>
  )
}

/** The head: eyebrow, title and its actions, its line, Compare. */
function Head({
  ctx,
  fw,
  page,
  raw,
  styled,
}: {
  ctx: Ctx
  fw: DocsFramework
  page: PageData
  raw: string
  /** The styled item's page, where the /ui section has one. */
  styled: string | null
}) {
  const { prev, next } = neighbours(ctx)
  // This page as Markdown in this framework; Web's is its example, the API being React's.
  const markdown = () =>
    isWeb(fw)
      ? named(
          `# ${ctx.comp.label} (Web)\n\n## Usage\n\n\`\`\`html\n${forCopy(raw).trimEnd()}\n\`\`\`\n`,
        )
      : named(
          pageMarkdown({
            label: ctx.comp.label,
            fw: ctx.fwId,
            fwLabel: fw.label,
            lang: fw.lang,
            data: page.data,
            content: page.content,
            order: page.order,
            source: shownSource(raw, ctx.fwId, page.data?.component ?? '', {}).code,
          }),
        )
  return (
    <header className="cp-head">
      <p className="u-row u-eyebrow">
        <span>{ctx.comp.group}</span>
        <span aria-hidden="true">·</span>
        <span className="ds-dot" style={{ background: fw.color }} aria-hidden="true" />
        <b>{fw.label}</b>
      </p>
      <PageTitle title={ctx.comp.label}>
        <PageActions
          markdown={markdown}
          github={sourceUrl(fw.id, page.id)}
          prev={{ href: hrefOf(fw.id, prev.id), label: prev.label }}
          next={{ href: hrefOf(fw.id, next.id), label: next.label }}
        />
      </PageTitle>
      <p className="u-lead">{introLine(ctx)}</p>
      {styled && <CrossLink href={styled} fw={ctx.fw.id} label={ctx.comp.label} />}
      {isComparable(page.data) && !isWeb(fw) && (
        <p className="u-more u-row cp-headlinks">
          <a href={`/compare/${page.id}?framework=${fw.id}`}>
            Compare in {word(frameworks.length)} frameworks
          </a>
        </p>
      )}
    </header>
  )
}

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="u-h2">
        {title}
      </h2>
      {children}
    </section>
  )
}

function Installation({ ctx, fw }: { ctx: Ctx; fw: DocsFramework }) {
  const copy = useCopyText(ctx)
  const command = `npm i ${NAMED_SCOPE}/${fw.id}`
  return (
    <Section id="installation" title="Installation">
      <div className="u-row u-install">
        <code>{command}</code>
        <Button
          className="u-btn"
          data-variant="ghost"
          onClick={() => void copy(command, 'Install command copied')}
        >
          Copy
        </Button>
      </div>
      <p className="u-note">
        Not on npm yet. The package goes out under the chosen name.
        {isWeb(fw) &&
          ` ${NAMED_SCOPE}/web is private to the repository's workspace until then: add it as a workspace dependency, and import each component from ${NAMED_SCOPE}/web/${ctx.comp.id}.`}
      </p>
    </Section>
  )
}

/** The names a web element goes by, above the API tables, which list React's. */
function WebNames() {
  return (
    <p className="u-p">
      The tables name the props as React writes them. On the web elements, a string, number, boolean
      or enum option is a kebab-case attribute (<code>loopFocus</code> is <code>loop-focus</code>)
      with a camel-case property, any other option is a property only, and each{' '}
      <code>on&lt;Key&gt;Change</code> is a <code>&lt;key&gt;change</code> event with{' '}
      <code>detail: {'{ value, details }'}</code>.
    </p>
  )
}

function Anatomy({ ctx }: { ctx: Ctx }) {
  const data = ctx.data
  const code = useMemo(
    () => (data ? anatomyCode(data, ctx.tree, ctx.fwId) : ''),
    [data, ctx.tree, ctx.fwId],
  )
  return (
    <Section id="anatomy" title="Anatomy">
      {data && !data.parts.length ? (
        <p className="u-p">
          {ctx.comp.label} has no parts. Import its functions from{' '}
          <code>{`${NAMED_SCOPE}/${ctx.fwId}/${ctx.comp.id}`}</code> and call them.
        </p>
      ) : code ? (
        <>
          <p className="u-p">Import the component and assemble its parts:</p>
          <div className="u-box">
            <Code code={code} lang={markupLang(ctx.fwId)} />
          </div>
        </>
      ) : (
        <p className="u-p">The parts of {ctx.comp.label} are not generated yet.</p>
      )}
    </Section>
  )
}

/** Keyboard and accessibility: the content file's tables and its focus order. */
function Keyboard({ ctx }: { ctx: Ctx }) {
  const keys = keyRows(ctx)
  const set = a11yRows(ctx)
  const focus = listOf(ctx.content?.sections.get('Focus order'))
  return (
    <Section id="keyboard" title="Keyboard and accessibility">
      <h3 className="cp-h3">Keyboard</h3>
      {keys.length ? (
        <ScrollBox label="Keyboard">
          <table className="u-tbl" data-keys="">
            <caption className="sr">Keyboard</caption>
            <thead>
              <tr>
                <th scope="col" className="cp-w34">
                  Keys
                </th>
                <th scope="col">Does</th>
                <th scope="col" className="cp-w18">
                  Part
                </th>
              </tr>
            </thead>
            <tbody>
              {keys.map((k, i) => (
                <tr key={i}>
                  <td>
                    <span className="cp-keys">
                      {k.keys.map((chord, j) => (
                        <span key={j} className="cp-chord">
                          {chord.map((key, n) => (
                            <kbd key={n} className="cp-kbd">
                              {key}
                            </kbd>
                          ))}
                        </span>
                      ))}
                    </span>
                  </td>
                  <td dangerouslySetInnerHTML={{ __html: named(k.html) }} />
                  <td className="cp-muted">{k.part}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollBox>
      ) : (
        <p
          className="u-p"
          dangerouslySetInnerHTML={{
            __html: named(proseHtml(ctx, 'Keyboard')) || 'Not written yet.',
          }}
        />
      )}
      <h3 className="cp-h3">Accessibility</h3>
      {set.length ? (
        <ScrollBox label="What the parts set">
          <table className="u-tbl" data-a11y="">
            <caption className="sr">What the parts set</caption>
            <thead>
              <tr>
                <th scope="col" className="cp-w18">
                  Part
                </th>
                <th scope="col">Sets</th>
                <th scope="col">So that</th>
              </tr>
            </thead>
            <tbody>
              {set.map((r, i) => (
                <tr key={i}>
                  <td>{r.part}</td>
                  <td dangerouslySetInnerHTML={{ __html: named(r.sets) }} />
                  <td className="cp-muted" dangerouslySetInnerHTML={{ __html: named(r.why) }} />
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollBox>
      ) : (
        <p
          className="u-p"
          dangerouslySetInnerHTML={{
            __html: named(proseHtml(ctx, 'Accessibility')) || 'Not written yet.',
          }}
        />
      )}
      {focus.length > 0 && (
        <>
          <h3 className="cp-h3">Focus order</h3>
          <ol className="cp-focus">
            {focus.map((f, i) => (
              <li key={i} dangerouslySetInnerHTML={{ __html: named(inline(f)) }} />
            ))}
          </ol>
        </>
      )}
    </Section>
  )
}

/** The content file's migration notes: prose, a list and before and after code. */
function ComingFrom({ section }: { section: string }) {
  return (
    <Section id="coming" title="Coming from @base-ui/react">
      {blocksOf(section).map((b, i) =>
        b.kind === 'code' ? (
          <div key={i} className="u-box">
            <Code code={b.code} lang={b.lang} />
          </div>
        ) : b.kind === 'ul' ? (
          <ul key={i} className="cp-focus">
            {b.items.map((t, j) => (
              <li key={j} dangerouslySetInnerHTML={{ __html: named(inline(t)) }} />
            ))}
          </ul>
        ) : (
          <p key={i} className="u-p" dangerouslySetInnerHTML={{ __html: named(inline(b.text)) }} />
        ),
      )}
    </Section>
  )
}

function Pagination({ ctx }: { ctx: Ctx }) {
  const { prev, next } = neighbours(ctx)
  return (
    <nav aria-label="Pagination" className="u-pager">
      <a href={hrefOf(ctx.fw.id, prev.id)} rel="prev">
        <span>Previous</span>
        {prev.label}
      </a>
      <a href={hrefOf(ctx.fw.id, next.id)} rel="next">
        <span>Next</span>
        {next.label}
      </a>
    </nav>
  )
}
