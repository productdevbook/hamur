import {AgentLine} from '../../../components/AgentLine'
/**
 * `/ui/components/:name`: one item of `packages/ui/registry.ts`, in the section's
 * framework. On the wall the title, its line, the live preview and its keys; then the preview's code,
 * Installation (CLI and by hand), Usage, the files of the registry JSON, the looks its `cva` calls
 * give, Examples, the headless API reference, previous and next. The prose is
 * `packages/ui/docs/<name>.md`; nothing on the page names a component.
 */
import { Tabs } from '@hamur/ui-react/tabs'
import { param, read, useData, useHead, type DataOf } from '@hamur/adapter-react'
import type { PageMeta } from 'hamur/app'
import { getUiItem, listUiItemParams } from '#server'
import { useState } from 'react'
import { GITHUB_URL } from '../../../../../ui-showcase/src/layout'
import type { FrameworkInfo } from '../../../../../ui-showcase/src/shared'
import { PageActions } from '../../../components/PageActions'
import { CodeBlock, Command, Section, Steps, Wall } from '../../../components/parts'
import { ScrollBox } from '../../../components/ScrollBox'
import { withFramework } from '../../../components/Sections'
import { Article, type RailLink, type TocItem } from '../../../components/Shell'
import { UiExample, UiPreview, UiPreviewCode, useUiSource } from '../../../components/UiExample'
import { EmittedFile, UiLayout, UiPager, addCommand } from '../../../components/UiLayout'
import { uiPageMarkdown } from '../../../lib/export'
import { named } from '../../../lib/live'
import { inline } from '../../../lib/md'
import { pageOf } from '../../../lib/pages'
import {
  exportedNames,
  importCode,
  looksOf,
  styledOptions,
  type Look,
  type ProofTools,
  type ShownItem,
} from '../../../lib/ui-code'
import { hasUiExample } from '../../../lib/ui-examples'

export const meta = { dynamicParams: false } satisfies PageMeta
export const entries = listUiItemParams
export const reads = { page: read(getUiItem, { name: param('name') }) }

type Page = DataOf<typeof reads>['page']

/** A paragraph of the prose file as HTML (code spans, bold, links). */
const docsLinks = (text: string, fw: string) =>
  text.replace(/\]\((\/docs\/[^)]+)\)/g, (_, href) => '](' + withFramework(href, fw) + ')')

const html = (text: string) =>
  text
    .split(/\n\s*\n/)
    .map((p) => `<p>${inline(p.replace(/\s*\n\s*/g, ' '))}</p>`)
    .join('')

export default function UiComponentPage() {
  const page = useData(reads).page
  useHead({
    title: `${page.title} · UI`,
    meta: [
      { name: 'description', content: page.prose?.lead ?? '' },
      { name: 'robots', content: 'noindex' },
    ],
  })
  const examples = page.prose?.examples.length
    ? page.prose.examples
    : [{ id: page.name, title: 'Default', how: '' }]
  const headless = page.headless ? pageOf(page.headless) : null
  const lead = page.prose?.lead || `${page.title}, styled with the theme's tokens.`
  return (
    <UiLayout counterpart={headless && `/docs/${headless.id}`}>
      {(fw, setFramework) => {
        const item = page.item[fw.id]
        const options = styledOptions(page.name, fw.id)
        const looks = item ? [...looksOf(item.files), ...options] : []
        const looksTitle = options.length ? 'Styled props' : 'Variants and sizes'
        // A component with many looks has a preview of all of them, which stands on the wall.
        const all = `${page.name}-looks`
        const main = hasUiExample(fw.id, all) ? all : page.name
        const toc: TocItem[] = [
          { id: 'installation', label: 'Installation' },
          { id: 'usage', label: 'Usage' },
          ...(item ? [{ id: 'files', label: filesTitle(item) }] : []),
          ...(looks.length ? [{ id: 'looks', label: looksTitle }] : []),
          { id: 'examples', label: 'Examples' },
          ...examples.map((e): TocItem => ({ id: `ex-${e.id}`, label: e.title, depth: 1 })),
          { id: 'api', label: 'API reference' },
        ]
        return (
          <>
            <div className="cp-head">
              <Wall
                compact
                crumb={<a href="/ui/components">Styled components</a>}
                title={page.title}
                lead={lead}
                actions={<Actions page={page} fw={fw} lead={lead} />}
              >
                <UiPreview
                  fw={fw}
                  id={main}
                  shape={page.shapes[main]}
                  label={page.title}
                  keys={page.keys}
                  ids={page.keysOf}
                />
              </Wall>
            </div>
            {hasUiExample(fw.id, main) && (
              <div className="ds-wide">
                <UiPreviewCode fw={fw} id={main} install={{ item, tools: page.tools }} onFramework={setFramework} />
              </div>
            )}
            <Article toc={toc} links={railLinks(page, fw.id)}>
 <AgentLine id={page.headless??page.name}/>
              {!page.ready.includes(fw.id) && (
                <div role="note" className="u-callout" data-ui-not-ready="">
                  <p>
                    <b>Not built for {fw.label} yet.</b> Ready in{' '}
                    {page.ready.map((id) => id[0].toUpperCase() + id.slice(1)).join(', ')}.
                  </p>
                </div>
              )}
              <Section id="installation" title="Installation">
                {item ? (
                  <Installation fw={fw} item={item} tools={page.tools} />
                ) : (
                  <p>No {fw.label} item yet.</p>
                )}
              </Section>
              <Section id="usage" title="Usage">
                {item && (
                  <CodeBlock
                    code={importCode(fw.id, page.name, exportedNames(item.files))}
                    lang={fw.lang}
                  />
                )}
                {page.prose?.usage && (
                  <div dangerouslySetInnerHTML={{ __html: named(html(docsLinks(page.prose.usage, fw.id))) }} />
                )}
              </Section>
              {item && (
                <Section id="files" title={filesTitle(item)}>
                  {item.files.map((file) => (
                    <EmittedFile
                      key={file.target}
                      fw={fw.id}
                      target={file.target}
                      code={file.content}
                    />
                  ))}
                </Section>
              )}
              {looks.length > 0 && <Looks looks={looks} title={looksTitle} />}
              <Section id="examples" title="Examples">
                {examples.map((e) => (
                  <div key={e.id}>
                    <h3 id={`ex-${e.id}`}>{e.title}</h3>
                    {e.how && <p dangerouslySetInnerHTML={{ __html: named(inline(docsLinks(e.how, fw.id))) }} />}
                    {/* Mounting the preview at the top again would run it twice: Toast's two
                        Toasters share one manager, so a click showed two toasts. */}
                    {e.id === main ? (
                      <p data-ui-default-example="">
                        <a href="#preview">Its preview and code are at the top of the page.</a>
                      </p>
                    ) : (
                      <UiExample
                        install={{ item, tools: page.tools }}
                        fw={fw}
                        id={e.id}
                        shape={page.shapes[e.id]}
                        label={`${page.title}: ${e.title}`}
                      />
                    )}
                  </div>
                ))}
                {page.prose?.notes && (
                  <div dangerouslySetInnerHTML={{ __html: named(html(docsLinks(page.prose.notes, fw.id))) }} />
                )}
              </Section>
              <Section id="api" title="API reference">
                {page.prose?.api ? (
                  <div dangerouslySetInnerHTML={{ __html: named(html(docsLinks(page.prose.api, fw.id))) }} />
                ) : options.length ? (
                  <p>
                    See <a href="#looks">styled props</a> for {options[0].part} and its defaults.
                    {page.headless && (
                      <> See <a href={withFramework(`/docs/${page.headless}`, fw.id)}>{headless?.label ?? page.title}</a> for behavior and keyboard controls.</>
                    )}
                  </p>
                ) : page.headless ? (
                  <p>
                    The styled parts pass every prop to the headless part they wrap and add classes.
                    The props, data attributes and keyboard are on{' '}
                    <a href={withFramework(`/docs/${page.headless}`, fw.id)}>
                      {headless?.label ?? page.title}&apos;s API reference
                    </a>
                    .
                  </p>
                ) : (
                  <p>
                    {page.title} wraps no headless component of its own: its parts are elements with
                    classes, and their props are the element&apos;s.
                  </p>
                )}
              </Section>
              <UiPager
                prev={{ href: `/ui/components/${page.prev.name}`, label: page.prev.title }}
                next={{ href: `/ui/components/${page.next.name}`, label: page.next.title }}
              />
            </Article>
          </>
        )
      }}
    </UiLayout>
  )
}

const filesTitle = (item: ShownItem) => (item.files.length === 1 ? 'The file' : 'The files')

/** What each look prop takes. */
function Looks({ looks, title }: { looks: Look[]; title: string }) {
  const parts = title === 'Styled props' || new Set(looks.map((look) => look.part)).size > 1
  return (
    <Section id="looks" title={title}>
      <ScrollBox label={title}>
        <table className="u-tbl ui-looks">
          <thead>
            <tr>
              {parts && <th scope="col">Part</th>}
              <th scope="col">Prop</th>
              <th scope="col">Values</th>
              <th scope="col">Default</th>
            </tr>
          </thead>
          <tbody>
            {looks.map(({ part, prop, values, initial }) => (
              <tr key={`${part}-${prop}`}>
                {parts && <td>{part}</td>}
                <th scope="row">
                  <code>{prop}</code>
                </th>
                <td>
                  {values.map((value) => (
                    <code key={value}>{value}</code>
                  ))}
                </td>
                <td>{initial && <code>{initial}</code>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </ScrollBox>
    </Section>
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
        usage: docsLinks(page.prose?.usage ?? '', fw.id),
        apiText: docsLinks(page.prose?.api ?? '', fw.id) || styledOptions(page.name, fw.id)
          .map(({ part, prop, values, initial }) => `${part}.${prop} (${values.join(' | ')}), ${initial}`)
          .join('\n'),
        importCode: item ? importCode(fw.id, page.name, exportedNames(item.files)) : null,
        example,
        api: headless
          ? {
              label: headless.label,
              url: new URL(withFramework(`/docs/${headless.id}`, fw.id), window.location.href).href,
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
    >
      {item && (
        <a className="u-act" href={new URL(item.url).pathname} data-ui-json="">
          Registry JSON
        </a>
      )}
      {headless && (
        <a className="u-act" href={withFramework(`/docs/${headless.id}`, fw.id)} data-cross="docs">
          Headless {headless.label}
        </a>
      )}
    </PageActions>
  )
}

function railLinks(page: Page, fw: string): RailLink[] {
  return [
    ...(page.headless ? [{ href: withFramework(`/docs/${page.headless}`, fw), label: 'Headless docs' }] : []),
    {
      href: `${GITHUB_URL}/blob/HEAD/packages/ui/docs/${page.name}.md`,
      label: 'Edit this page',
    },
    { href: `${GITHUB_URL}/tree/HEAD/packages/ui`, label: 'View source' },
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
    <Tabs.Root value={how} onValueChange={(v) => setHow(String(v))} className="ui-how">
      <Tabs.List className="u-tabs" aria-label="Installation">
        <Tabs.Tab value="cli" className="u-tab">
          CLI
        </Tabs.Tab>
        <Tabs.Tab value="hand" className="u-tab">
          By hand
        </Tabs.Tab>
      </Tabs.List>
      <Tabs.Panel value="cli">
        <Command command={addCommand(fw.id, item.url, tools)} label="Add command" />
        <p>
          {deps.length > 0 && <>It also adds {deps.join(', ')}. </>}
          The app needs its setup first: <a href="/ui/installation">Installation</a>.
        </p>
      </Tabs.Panel>
      <Tabs.Panel value="hand" data-ui-manual="">
        <Steps>
          {item.dependencies.length > 0 && (
            <li>
              <p>Install the packages it imports:</p>
              <Command command={named(`npm i ${item.dependencies.join(' ')}`)} label="Install" />
            </li>
          )}
          {deps.length > 0 && (
            <li>
              <p>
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
            <p>
              Copy <a href="#files">{filesTitle(item).toLowerCase()}</a> into the app.
            </p>
          </li>
        </Steps>
      </Tabs.Panel>
    </Tabs.Root>
  )
}
