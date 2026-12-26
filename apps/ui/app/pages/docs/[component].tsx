import {AgentLine} from '../../components/AgentLine'
/**
 * `/docs/:component`: one component in the framework of `?framework=`. This is the template for
 * every page of `app/lib/pages.ts`, and it names no part and no prop.
 *
 * Top to bottom: on the wall, the group and framework, the title with its actions, its line, the
 * live example and its keys; then the code under the framework tabs; then, at a reading measure,
 * Status, Installation, Anatomy, Examples, API reference, Keyboard and accessibility, Or another
 * part, Coming from Base UI, previous and next. The rail lists the sections, each example and part.
 */
import { Tabs } from '@hamur/ui-react/tabs'
import { useEffect, useMemo, useState } from 'react'
import { param, read, searchParam, useData, useHead, useRouter } from '@hamur/adapter-react'
import { $fetch, type PageMeta } from 'hamur/app'
import { getDocsPage, listDocsParams } from '#server'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import { forCopy, frameworks } from '../../../../ui-showcase/src/shared'
import { isWeb, type DocsFramework } from '../../lib/web'
import { ApiReference } from '../../components/ApiTables'
import { Chord } from '../../components/Cap'
import { Highlighted } from '../../components/Code'
import { useDocsFramework } from '../../components/links'
import { ExampleBlock, Preview, PreviewCode } from '../../components/LivePreview'
import { PageActions } from '../../components/PageActions'
import { CodeBlock, Command, Section, Wall } from '../../components/parts'
import { ScrollBox } from '../../components/ScrollBox'
import { withFramework } from '../../components/Sections'
import { UI_ON } from '../../lib/nav'
import { Article, Shell, type RailLink, type TocItem } from '../../components/Shell'
import { StatusCard } from '../../components/StatusCard'
import { isComparable } from '../../lib/comparable'
import { pageMarkdown } from '../../lib/export'
import { NAMED_SCOPE, anatomyCode, markupLang, named } from '../../lib/live'
import { blocksOf, inline, listOf, plain, proseOf, tableOf } from '../../lib/md'
import { codeURL, groupId, pageOf } from '../../lib/pages'
import {
  a11yRows,
  ctxOf,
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

import type { DocsPageData, Redirect } from '../../../server/docs'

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
          meta: [
            { name: 'description', content: plain(data.content?.sections.get('Intro') ?? '') },
          ],
          link: data.styles ? [{ rel: 'stylesheet', href: data.styles }] : [],
        },
  )
  return 'redirect' in data ? <Moved to={data} /> : <Docs page={data} />
}

/** The redirect page: client side, keeping `?framework=`; a link without script. */
function Moved({ to }: { to: Redirect }) {
  const { navigate } = useRouter()
  const href = `/docs/${to.redirect}/${to.hash}`
  useEffect(() => {
    void navigate(`/docs/${to.redirect}${window.location.search}${to.hash}`, { replace: true })
  }, [to, navigate])
  return (
    <Shell area="components">
      <Wall title="Moved" />
      <Article>
        <p>
          This example is on <a href={href}>{pageOf(to.redirect)?.label ?? to.redirect}</a>&apos;s
          page.
        </p>
      </Article>
    </Shell>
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
  const other = page.content?.sections.get('Or something else')

  const toc: TocItem[] = [
    { id: 'installation', label: 'Installation' },
    ...(web ? [] : [{ id: 'anatomy', label: 'Anatomy' }]),
    { id: 'examples', label: 'Examples' },
    ...tabs.map((t): TocItem => ({ id: `ex-${t.key}`, label: t.title, depth: 1 })),
    { id: 'api', label: 'API reference' },
    ...parts.map((p): TocItem => ({ id: `api-${p.name}`, label: p.name, depth: 1 })),
    { id: 'keyboard', label: 'Keyboard and accessibility' },
    ...(other ? [{ id: 'other', label: 'Or another part' }] : []),
    ...(coming ? [{ id: 'coming', label: 'Coming from @base-ui/react' }] : []),
  ]
  const links: RailLink[] = [
    ...(page.content
      ? [
          {
            href: `${GITHUB_URL}/blob/HEAD/apps/ui-showcase/src/content/${page.id}.md`,
            label: 'Edit this page',
          },
        ]
      : []),
    { href: sourceUrl(fw.id, page.id), label: 'View source' },
    { href: `${GITHUB_URL}/issues/new`, label: 'Report an issue' },
    // The styled component's page, where the /ui section is built (lib/ui-gate.ts).
    ...(UI_ON && page.ui ? [{ href: `/ui/components/${page.ui}`, label: 'Styled version' }] : []),
  ]

  const styled = UI_ON && page.ui ? `/ui/components/${page.ui}` : null
  const highlighted = useHighlights(page, fw.id)
  return (
    <Highlighted.Provider value={highlighted}>
      <Shell area="components" framework={[fw, setFramework]} page={comp} counterpart={styled}>
        <Tabs.Root
          className="cp-page"
          data-component={page.id}
          data-fw={fw.id}
          value={fw.id}
          onValueChange={(v) => v !== fw.id && setFramework(String(v))}
        >
          <Head ctx={ctx} fw={fw} page={page} raw={raw} styled={styled} />
          <div className="ds-wide">
            <PreviewCode ctx={ctx} fw={fw} raw={raw} />
          </div>
          <Article toc={toc} links={links}>
 {UI_ON&&<AgentLine id={page.id}/>}
            {!web && <StatusCard ctx={ctx} />}
            <Installation ctx={ctx} fw={fw} />
            {!web && <Anatomy ctx={ctx} />}
            <Section id="examples" title="Examples">
              {tabs.length ? (
                tabs.map((t) => (
                  <div key={t.key}>
                    <h3 id={`ex-${t.key}`}>{t.title}</h3>
                    <p dangerouslySetInnerHTML={{ __html: named(inline(t.how)) }} />
                    <ExampleBlock shape={page.shape} ctx={ctx} tab={t} />
                  </div>
                ))
              ) : (
                <p dangerouslySetInnerHTML={{ __html: named(inline(examplesProse(ctx))) }} />
              )}
            </Section>
            <ApiReference ctx={ctx} web={web} note={web ? <WebNames /> : undefined} />
            <Keyboard ctx={ctx} />
            {other && <Other section={other} fw={fw.id} />}
            {coming && <ComingFrom section={coming} />}
            <Pagination ctx={ctx} />
          </Article>
        </Tabs.Root>
      </Shell>
    </Highlighted.Provider>
  )
}

/** The wall: the group and framework, the title and its actions, its line, the live example. */
function Head({
  ctx,
  fw,
  page,
  raw,
  styled,
}: {
  ctx: Ctx
  fw: DocsFramework
  page: DocsPageData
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
    <div className="cp-head">
      <Wall
        compact
        crumb={
          <>
            <a href={`/components?framework=${fw.id}#${groupId(ctx.comp.group)}`}>
              {ctx.comp.group}
            </a>
            <b>{fw.label}</b>
          </>
        }
        title={ctx.comp.label}
        lead={introLine(ctx)}
        actions={
          <PageActions
            markdown={markdown}
            github={sourceUrl(fw.id, page.id)}
            prev={{ href: hrefOf(fw.id, prev.id), label: prev.label }}
            next={{ href: hrefOf(fw.id, next.id), label: next.label }}
          >
            {styled && (
              <a className="u-act" href={withFramework(styled, ctx.fw.id)} data-cross="ui">
                Styled
              </a>
            )}
            {isComparable(page.data) && !isWeb(fw) && (
              <a className="u-act" href={`/compare/${page.id}?framework=${fw.id}`}>
                Compare
              </a>
            )}
          </PageActions>
        }
      >
        <Preview
          shape={page.shape}
          ctx={ctx}
          fw={fw}
          raw={raw}
          keys={page.keys}
          ids={page.keysOf}
        />
      </Wall>
    </div>
  )
}

function Installation({ ctx, fw }: { ctx: Ctx; fw: DocsFramework }) {
  const command = `npm i ${NAMED_SCOPE}/ui-${fw.id}`
  return (
    <Section id="installation" title="Installation">
      <Command command={command} label="Install command" />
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
    <p>
      A plain name is an attribute (<code>loop-focus</code>) or an event, and a name that starts
      with a dot is a property (<code>.value</code>). A string, number, boolean or enum option is an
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
        <p>
          {ctx.comp.label} has no parts. Import its functions from{' '}
          <code>{`${NAMED_SCOPE}/ui-${ctx.fwId}/${ctx.comp.id}`}</code> and call them.
        </p>
      ) : code ? (
        <>
          <p>Import the component and assemble its parts:</p>
          <CodeBlock code={code} lang={markupLang(ctx.fwId)} />
        </>
      ) : (
        <p>The parts of {ctx.comp.label} are not generated yet.</p>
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
      <h3>Keyboard</h3>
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
                        <Chord key={j} keys={chord} />
                      ))}
                    </span>
                  </td>
                  <td dangerouslySetInnerHTML={{ __html: named(k.html) }} />
                  <td className="u-muted">{k.part}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollBox>
      ) : (
        <p
          dangerouslySetInnerHTML={{
            __html: named(proseHtml(ctx, 'Keyboard')) || 'Not written yet.',
          }}
        />
      )}
      <h3>Accessibility</h3>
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
                  <td className="u-muted" dangerouslySetInnerHTML={{ __html: named(r.why) }} />
                </tr>
              ))}
            </tbody>
          </table>
        </ScrollBox>
      ) : (
        <p
          dangerouslySetInnerHTML={{
            __html: named(proseHtml(ctx, 'Accessibility')) || 'Not written yet.',
          }}
        />
      )}
      {focus.length > 0 && (
        <>
          <h3>Focus order</h3>
          <ol>
            {focus.map((f, i) => (
              <li key={i} dangerouslySetInnerHTML={{ __html: named(inline(f)) }} />
            ))}
          </ol>
        </>
      )}
    </Section>
  )
}

/** The parts to use instead, from the content file's table. */
function Other({ section, fw }: { section: string; fw: string }) {
  const link = (id: string) => (pageOf(id) ? hrefOf(fw, id) : null)
  const lead = proseOf(section)
  return (
    <Section id="other" title="Or another part">
      {lead && <p dangerouslySetInnerHTML={{ __html: named(inline(lead, link)) }} />}
      <dl className="cp-other">
        {(tableOf(section)?.rows ?? []).map(([part, when]) => (
          <div key={part}>
            <dt dangerouslySetInnerHTML={{ __html: named(inline(part, link)) }} />
            <dd dangerouslySetInnerHTML={{ __html: named(inline(when, link)) }} />
          </div>
        ))}
      </dl>
    </Section>
  )
}

/** The content file's migration notes: prose, a list and before and after code. */
function ComingFrom({ section }: { section: string }) {
  return (
    <Section id="coming" title="Coming from @base-ui/react">
      {blocksOf(section).map((b, i) =>
        b.kind === 'code' ? (
          <CodeBlock key={i} code={b.code} lang={b.lang} />
        ) : b.kind === 'ul' ? (
          <ul key={i}>
            {b.items.map((t, j) => (
              <li key={j} dangerouslySetInnerHTML={{ __html: named(inline(t)) }} />
            ))}
          </ul>
        ) : (
          <p key={i} dangerouslySetInnerHTML={{ __html: named(inline(b.text)) }} />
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
