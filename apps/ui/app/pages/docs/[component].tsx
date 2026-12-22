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
import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { param, read, searchParam, useData, useHead, useRouter } from '@hamur/adapter-react'
import { $fetch, type PageMeta } from 'hamur/app'
import { getDocsPage, listDocsParams } from '#server'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import { forCopy, frameworks } from '../../../../ui-showcase/src/site'
import { isWeb, type DocsFramework } from '../../lib/web'
import { ApiReference } from '../../components/ApiTables'
import {
  DocsLayout,
  useFrameworkParam,
  type RailLink,
  type TocItem,
} from '../../components/DocsLayout'
import { useDocsFramework } from '../../components/links'
import {
  Code,
  ExampleBlock,
  Highlighted,
  PageToasts,
  Preview,
  useCopyText,
} from '../../components/LivePreview'
import { PageActions, PageTitle } from '../../components/PageActions'
import { ScrollBox } from '../../components/ScrollBox'
import { CrossLink, UI_ON } from '../../components/Sections'
import { StatusCard } from '../../components/StatusCard'
import { isComparable } from '../../lib/comparable'
import { pageMarkdown } from '../../lib/export'
import { NAMED_SCOPE, anatomyCode, markupLang, named } from '../../lib/live'
import { blocksOf, inline, listOf, plain } from '../../lib/md'
import { ctxOf } from '../../lib/model'
import { codeURL, pageOf } from '../../lib/pages'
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
} from '../../lib/sections'
import { shownSource } from '../../lib/source'
import '../../lib/component-page.css'

import type { PageData } from '../../lib/model'
import type { DocsPageData, Redirect } from '../../../server/docs'

const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven']
const word = (n: number) => WORDS[n] ?? String(n)

/** Where each framework's package lives in the repository. */
const PACKAGE_DIR = (fw: string) => `ui-${fw}`

/** The component's source in a framework's package, on GitHub (the rail's View source). */
const sourceUrl = (fw: string, id: string) =>
  `${GITHUB_URL}/tree/HEAD/packages/${PACKAGE_DIR(fw)}/src/${id}`

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listDocsParams
export const reads = {
  page: read(getDocsPage, {
    component: param('component'),
    framework: searchParam<string | string[] | undefined>('framework'),
  }),
}

export default function DocsPage() {
  const data = useData(reads).page
  useHead(
    'redirect' in data
      ? { title: 'Moved', meta: [{ name: 'robots', content: 'noindex' }] }
      : {
          title: `${pageOf(data.id)?.label ?? 'Component'}`,
          meta: [{ name: 'description', content: plain(data.content?.sections.get('Intro') ?? '') }],
          link: data.styles ? [{ rel: 'stylesheet', href: data.styles }] : [],
        },
  )
  return <PageToasts>{'redirect' in data ? <Moved to={data} /> : <Docs page={data} />}</PageToasts>
}

/** The redirect page: client side, keeping `?framework=`; a link without script. */
function Moved({ to }: { to: Redirect }) {
  const { navigate } = useRouter()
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

/**
 * The page's highlighted code in `framework`: what the page read, or, after the framework tab
 * chose another, its file (`codeURL`); the plain code shows until then.
 */
function useHighlights(page: DocsPageData, framework: string) {
  const key = `${page.id}/${framework}`
  const sent = page.highlighted[framework]
  const [fetched, setFetched] = useState<{ key: string; html: Record<string, string> } | null>(null)
  useEffect(() => {
    if (sent) return
    let live = true
    $fetch<Record<string, string>>(codeURL(page.id, framework))
      .then((html) => live && setFetched({ key, html }))
      .catch(() => {})
    return () => {
      live = false
    }
  }, [sent, key, page.id, framework])
  return sent ?? (fetched?.key === key ? fetched.html : {})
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
  const highlighted = useHighlights(page, fw.id)
  return (
    <Highlighted.Provider value={highlighted}>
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
          <ApiReference ctx={ctx} web={web} note={web ? <WebNames /> : undefined} />
          <Keyboard ctx={ctx} />
          {coming && <ComingFrom section={coming} />}
          <Pagination ctx={ctx} />
        </div>
      </DocsLayout>
    </Highlighted.Provider>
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
  const command = `npm i ${NAMED_SCOPE}/ui-${fw.id}`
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
      {isWeb(fw) && (
        <p className="u-note">
          Import each component from {`${NAMED_SCOPE}/ui-web/${ctx.comp.id}`}.
        </p>
      )}
    </Section>
  )
}

/** How the web names read, above the API tables. */
function WebNames() {
  return (
    <p className="u-p">
      A plain name is an attribute (<code>loop-focus</code>) or an event, and a name that starts with
      a dot is a property (<code>.value</code>). A string, number, boolean or enum option is an
      attribute with a camel-case property of the same name; each change callback is an event with{' '}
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
          <code>{`${NAMED_SCOPE}/ui-${ctx.fwId}/${ctx.comp.id}`}</code> and call them.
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
