/**
 * `/docs`: where the docs start. Three ways in on the wall (1, 2 and 3 open them), then the install
 * command of the reader's framework, the first parts, the handbook and the tools.
 *
 * `/docs?component=<id>&framework=<f>`, the showcase's form of a docs address, moves to
 * `/docs/<id>`, which redirects again when the id is an example on another page.
 */
import { read, useData, useHead, useRouter } from '@hamur/adapter-react'
import { Fragment, useEffect, useRef } from 'react'
import { getDocsStart } from '#server'
import { GITHUB_URL } from '../../../../ui-showcase/src/layout'
import { frameworks } from '../../../../ui-showcase/src/shared'
import { Cap } from '../../components/Cap'
import { FrameworkCaps } from '../../components/FrameworkCaps'
import { useFrameworkParam } from '../../components/links'
import { PageActions } from '../../components/PageActions'
import { Case, Command, Section, Wall } from '../../components/parts'
import { ScrollBox } from '../../components/ScrollBox'
import { withFramework } from '../../components/Sections'
import { Article, Shell, type TocItem } from '../../components/Shell'
import { HANDBOOK, handbookHref } from '../../lib/handbook'
import { integrationPage } from '../../lib/integration-pages'
import { UI_ON } from '../../lib/nav'
import { shownPageMarkdown } from '../../lib/page-markdown'
import { pageOf, pages } from '../../lib/pages'
import { hrefOf } from '../../lib/sections'
import { useShortcuts } from '../../lib/shortcuts'
import { webFramework } from '../../lib/web'
import '../../lib/docs-pages.css'

const DESCRIPTION =
  'Start with one component: the install command of your framework, the handbook, the integrations and the MCP server.'

export const reads = { page: read(getDocsStart) }

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'Docs', text: DESCRIPTION } }

const TOC: TocItem[] = [
  { id: 'install', label: 'Install' },
  { id: 'parts', label: 'First parts' },
  { id: 'handbook', label: 'Handbook' },
  { id: 'tools', label: 'Tools' },
]

const ROUTES = [
  {
    title: 'I want one part now',
    text: 'Install the package and render a Switch.',
    href: '/handbook/quick-start',
    label: 'Quick start',
  },
  {
    title: 'I compare libraries',
    text: 'See one part run in five frameworks, with sizes.',
    href: '/compare',
    label: 'Compare',
  },
  ...(UI_ON
    ? [
        {
          title: 'I have an app and shadcn/ui',
          text: 'Add styled files with the CLI you already use.',
          href: '/ui/installation',
          label: 'Styled layer',
        },
      ]
    : []),
]

const FIRST = [
  'button',
  'dialog',
  'menu',
  'combobox',
  'select',
  'date-picker',
  'data-table',
  'toast',
  'tabs',
  'tooltip',
  'switch',
  'slider',
].flatMap((id) => pageOf(id) ?? [])

function Routes({ fw }: { fw: string }) {
  const board = useRef<HTMLDivElement>(null)
  const { navigate } = useRouter()
  useShortcuts(board, (key) => {
    const route = ROUTES[Number(key) - 1]
    if (route) void navigate(withFramework(route.href, fw))
    return !!route
  })
  return (
    <Case join ref={board} className="dp-routes">
      {ROUTES.map((route, i) => (
        <a key={route.href} href={withFramework(route.href, fw)}>
          <Cap size={60} data-key={i + 1} aria-hidden="true">
            {String(i + 1)}
          </Cap>
          <span>
            <b>{route.title}</b>
            <span>{route.text}</span>
            <u>{route.label}</u>
          </span>
        </a>
      ))}
    </Case>
  )
}

export default function DocsStart() {
  const { packages } = useData(reads).page
  useHead({ title: 'Docs', meta: [{ name: 'description', content: DESCRIPTION }] })
  const { navigate } = useRouter()
  const framework = useFrameworkParam()
  const [fw, setFramework] = framework
  useEffect(() => {
    const params = new URLSearchParams(window.location.search)
    const id = params.get('component')
    if (!id) return
    params.delete('component')
    const search = params.size ? `?${params}` : ''
    void navigate(`/docs/${id}${search}${window.location.hash}`, { replace: true })
  }, [navigate])
  const integrations = integrationPage('integrations')
  return (
    <Shell area="docs" framework={framework}>
      <Wall
        title="Start with one part"
        lead="Every component is an import of its own. Take one, and leave the rest of your app as it is."
        actions={<PageActions markdown={shownPageMarkdown} />}
      >
        <Routes fw={fw.id} />
      </Wall>
      <Article
        toc={TOC}
        links={[
          { href: GITHUB_URL, label: 'Source on GitHub' },
          { href: `${GITHUB_URL}/issues/new`, label: 'Report an issue' },
        ]}
      >
        <Section id="install" title="Install">
          <p>Pick your framework. It stays picked on every page.</p>
          <FrameworkCaps
            frameworks={[...frameworks, webFramework]}
            current={fw}
            onChange={setFramework}
          />
          <Command command={`npm install @hamur/ui-${fw.id}`} label="Install command" />
          <ScrollBox label="Packages">
            <table className="u-tbl dp-names">
              <thead>
                <tr>
                  <th scope="col">Package</th>
                  <th scope="col">Needs</th>
                </tr>
              </thead>
              <tbody>
                {packages.map(({ name, needs }) => (
                  <tr key={name}>
                    <th scope="row">
                      <code>{name}</code>
                    </th>
                    <td>{needs}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollBox>
        </Section>
        <Section id="parts" title="Parts to start with">
          <p className="dp-parts">
            {FIRST.map((page) => (
              <Fragment key={page.id}>
                <a className="dp-part" href={hrefOf(fw.id, page.id)}>
                  {page.label}
                </a>{' '}
              </Fragment>
            ))}
            <a className="dp-part" href={`/components?framework=${fw.id}`}>
              All {pages.length}
            </a>
          </p>
        </Section>
        <Section id="handbook" title="Handbook">
          <ul className="dp-list">
            {HANDBOOK.map((page) => (
              <li key={page.slug}>
                <a className="dp-row" href={handbookHref(fw.id, page.slug)}>
                  <b>{page.label}</b> <span>{page.text}</span>
                </a>
              </li>
            ))}
          </ul>
        </Section>
        <Section id="tools" title="Tools">
          <ul className="dp-list">
            <li>
              <a className="dp-row" href={withFramework(integrations.path, fw.id)}>
                <b>Integrations</b> <span>{integrations.text}</span>
              </a>
            </li>
            <li>
              <a className="dp-row" href={withFramework('/mcp', fw.id)}>
                <b>MCP server</b> <span>Your coding agent reads these docs itself.</span>
              </a>
            </li>
          </ul>
        </Section>
      </Article>
    </Shell>
  )
}
