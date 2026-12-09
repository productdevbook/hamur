/**
 * `/ui/components/:name` (10 · Docs): one item of `packages/ui/registry.ts`, in the section's
 * framework. Title and one sentence, Preview/Code, Installation (CLI and Manual: the files from the
 * item's registry JSON), Usage, Examples, the headless API reference, previous and next. The prose
 * is `packages/ui/docs/<name>.md`; nothing on the page names a component.
 */
import { Tabs } from '@hamur/ui-react/tabs'
import { useState } from 'react'
import { data as routeData, useLoaderData, type LoaderFunctionArgs } from 'react-router'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import type { FrameworkInfo } from '../../../../ui-showcase/src/site'
import type { RailLink, TocItem } from '../../components/DocsLayout'
import { Code } from '../../components/LivePreview'
import { PageActions } from '../../components/PageActions'
import { CrossLink } from '../../components/Sections'
import { UiExample, useUiSource } from '../../components/UiExample'
import { Command, EmittedFile, UiLayout, UiSection, addCommand } from '../../components/UiLayout'
import { uiPageMarkdown } from '../../lib/export'
import { named } from '../../lib/live'
import { inline } from '../../lib/md'
import { pageOf } from '../../lib/pages'
import { exportedNames, importCode, type ShownItem } from '../../lib/ui-code'
import { headlessOf } from '../../lib/ui-plan'
import {
  proofTools,
  proseOf,
  shownItem,
  sourcePathsOf,
  uiItems,
  type ProofTools,
} from '../../lib/ui-registry.server'

export async function loader({ params, request }: LoaderFunctionArgs) {
  const name = params.name ?? ''
  const items = uiItems()
  const at = items.findIndex((item) => item.name === name)
  if (at < 0) throw routeData('No such component', { status: 404 })
  // The dev server's registry names its own origin; a build names the deploy origin.
  const origin = import.meta.env.DEV ? new URL(request.url).origin : __UI_ORIGIN__
  const prose = proseOf(name)
  const headless = headlessOf(name)
  return {
    ...items[at],
    prose,
    item: shownItem(name, origin),
    headless: pageOf(headless) ? headless : null,
    tools: proofTools(),
    sources: sourcePathsOf(name),
    prev: items[(at - 1 + items.length) % items.length],
    next: items[(at + 1) % items.length],
  }
}

type Page = Awaited<ReturnType<typeof loader>>

export const meta = ({ data }: { data?: Page }) => [
  { title: `${data?.title ?? 'Component'} · UI · hamur` },
  { name: 'description', content: data?.prose?.lead ?? '' },
  { name: 'robots', content: 'noindex' },
]

/** A paragraph of the prose file as HTML (code spans, bold, links). */
const html = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => `<p class="u-p">${inline(p.replace(/\s*\n\s*/g, ' '))}</p>`)
    .join('')

export default function UiComponentPage() {
  const page = useLoaderData<typeof loader>()
  const examples = page.prose?.examples.length
    ? page.prose.examples
    : [{ id: page.name, title: 'Default', how: '' }]
  const toc: TocItem[] = [
    { id: 'installation', label: 'Installation' },
    { id: 'usage', label: 'Usage' },
    { id: 'examples', label: 'Examples' },
    ...examples.map((e): TocItem => ({ id: `ex-${e.id}`, label: e.title, depth: 1 })),
    { id: 'api', label: 'API reference' },
  ]
  const headless = page.headless ? pageOf(page.headless) : null
  const lead = page.prose?.lead || `${page.title}, styled with the theme's tokens.`
  return (
    <UiLayout
      section="Components"
      title={page.title}
      lead={lead}
      toc={toc}
      links={railLinks(page)}
      counterpart={headless && `/docs/${headless.id}`}
      actions={(fw) => <Actions page={page} fw={fw} lead={lead} />}
    >
      {(fw, setFramework) => {
        const item = page.item[fw.id]
        return (
          <>
            {headless && (
              <CrossLink href={`/docs/${headless.id}`} fw={fw.id} label={headless.label} />
            )}
            <p className="u-more u-row cp-headlinks">
              <a href={item ? new URL(item.url).pathname : '#'} data-ui-json="">
                Registry item (JSON)
              </a>
            </p>
            {!page.ready.includes(fw.id) && (
              <div role="note" className="u-callout u-mt" data-ui-not-ready="">
                <p>
                  <b>Not built for {fw.label} yet.</b> Ready in{' '}
                  {page.ready.map((id) => id[0].toUpperCase() + id.slice(1)).join(', ')}.
                </p>
              </div>
            )}
            <div className="u-mt" id="preview">
              <UiExample
                fw={fw}
                id={page.name}
                label={page.title}
                main
                onFramework={setFramework}
              />
            </div>
            <UiSection id="installation" title="Installation">
              {item ? (
                <Installation fw={fw} item={item} tools={page.tools} />
              ) : (
                <p className="u-p">No {fw.label} item yet.</p>
              )}
            </UiSection>
            <UiSection id="usage" title="Usage">
              {page.prose?.usage && (
                <div dangerouslySetInnerHTML={{ __html: named(html(page.prose.usage)) }} />
              )}
              {item && (
                <div className="u-box">
                  <Code
                    code={importCode(fw.id, page.name, exportedNames(item.files))}
                    lang={fw.lang}
                  />
                </div>
              )}
            </UiSection>
            <UiSection id="examples" title="Examples">
              {examples.map((e) => (
                <div key={e.id}>
                  <h3 id={`ex-${e.id}`} className="cp-h3">
                    {e.title}
                  </h3>
                  {e.how && (
                    <p className="u-p" dangerouslySetInnerHTML={{ __html: named(inline(e.how)) }} />
                  )}
                  {/* The default is the preview at the top. Mounting it again here would run it
                      twice: Toast's two Toasters share one manager, so a click showed two toasts. */}
                  {e.id === page.name ? (
                    <p className="u-p" data-ui-default-example="">
                      <a href="#preview">Its preview and code are at the top of the page.</a>
                    </p>
                  ) : (
                    <UiExample fw={fw} id={e.id} label={`${page.title}: ${e.title}`} />
                  )}
                </div>
              ))}
              {page.prose?.notes && (
                <div dangerouslySetInnerHTML={{ __html: named(html(page.prose.notes)) }} />
              )}
            </UiSection>
            <UiSection id="api" title="API reference">
              {page.headless ? (
                <p className="u-p">
                  The styled parts pass every prop to the headless part they wrap and add classes.
                  The props, data attributes and keyboard are on{' '}
                  <a href={`/docs/${page.headless}`}>
                    {headless?.label ?? page.title}&apos;s API reference
                  </a>
                  .
                </p>
              ) : (
                <p className="u-p">
                  {page.title} wraps no headless component of its own: its parts are elements with
                  classes, and their props are the element&apos;s.
                </p>
              )}
            </UiSection>
            <nav aria-label="Pagination" className="u-pager">
              <a href={`/ui/components/${page.prev.name}`} rel="prev">
                <span>Previous</span>
                {page.prev.title}
              </a>
              <a href={`/ui/components/${page.next.name}`} rel="next">
                <span>Next</span>
                {page.next.title}
              </a>
            </nav>
          </>
        )
      }}
    </UiLayout>
  )
}

/** The title row's actions: the page as Markdown and its source, in the framework shown. */
function Actions({ page, fw, lead }: { page: Page; fw: FrameworkInfo; lead: string }) {
  const item = page.item[fw.id]
  const example = useUiSource(fw, page.name)
  const headless = page.headless ? pageOf(page.headless) : null
  const markdown = () =>
    named(
      uiPageMarkdown({
        title: page.title,
        fwLabel: fw.label,
        lang: fw.lang,
        lead,
        command: item ? addCommand(fw.id, item.url, page.tools) : null,
        adds: item?.registryDependencies ?? [],
        usage: page.prose?.usage ?? '',
        importCode: item ? importCode(fw.id, page.name, exportedNames(item.files)) : null,
        example,
        api: headless
          ? {
              label: headless.label,
              url: new URL(`/docs/${headless.id}`, window.location.href).href,
            }
          : null,
      }),
    )
  const source = page.sources[fw.id] ?? { path: 'packages/ui', dir: true }
  return (
    <PageActions
      markdown={markdown}
      github={`${GITHUB_URL}/${source.dir ? 'tree' : 'blob'}/HEAD/${source.path}`}
      prev={{ href: `/ui/components/${page.prev.name}`, label: page.prev.title }}
      next={{ href: `/ui/components/${page.next.name}`, label: page.next.title }}
    />
  )
}

function railLinks(page: Page): RailLink[] {
  return [
    ...(page.headless
      ? [{ href: `/docs/${page.headless}`, label: 'Headless docs', icon: 'list' as const }]
      : []),
    {
      href: `${GITHUB_URL}/blob/HEAD/packages/ui/docs/${page.name}.md`,
      label: 'Edit this page',
      icon: 'edit',
    },
    { href: `${GITHUB_URL}/tree/HEAD/packages/ui`, label: 'View source', icon: 'code' },
  ]
}

function Installation({
  fw,
  item,
  tools,
}: {
  fw: FrameworkInfo
  item: ShownItem
  tools: ProofTools
}) {
  const [how, setHow] = useState('cli')
  const deps = item.registryDependencies
  return (
    <Tabs.Root value={how} onValueChange={(v) => setHow(String(v))} className="u-card">
      <Tabs.List className="u-tabs" aria-label="Installation">
        <Tabs.Tab value="cli" className="u-tab">
          CLI
        </Tabs.Tab>
        <Tabs.Tab value="manual" className="u-tab">
          Manual
        </Tabs.Tab>
        <Tabs.Indicator className="u-tabs-indicator" />
      </Tabs.List>
      <Tabs.Panel value="cli" className="ui-pad">
        <Command command={addCommand(fw.id, item.url, tools)} label="Add command" />
        <p className="u-note">
          {deps.length > 0 && <>It also adds {deps.join(', ')}. </>}
          The app needs its setup first: <a href="/ui/installation">Installation</a>.
        </p>
      </Tabs.Panel>
      <Tabs.Panel value="manual" className="ui-pad" data-ui-manual="">
        <ol className="ui-steps">
          {item.dependencies.length > 0 && (
            <li>
              <p className="u-p">Install the packages it imports:</p>
              <Command command={named(`npm i ${item.dependencies.join(' ')}`)} label="Install" />
            </li>
          )}
          {deps.length > 0 && (
            <li>
              <p className="u-p">
                Add what it uses first:{' '}
                {deps.map((dep, i) => (
                  <span key={dep}>
                    {i > 0 && ', '}
                    <a href={dep === 'utils' ? '/ui/installation#utils' : `/ui/components/${dep}`}>
                      {dep}
                    </a>
                  </span>
                ))}
                .
              </p>
            </li>
          )}
          <li>
            <p className="u-p">
              Copy the {item.files.length === 1 ? 'file' : 'files'} into the app:
            </p>
            {item.files.map((file) => (
              <EmittedFile key={file.target} fw={fw.id} target={file.target} code={file.content} />
            ))}
          </li>
        </ol>
      </Tabs.Panel>
    </Tabs.Root>
  )
}
