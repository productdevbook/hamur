/**
 * `/mcp`: the site's MCP server at `/api/mcp`, what it is, how to add it to a coding agent and
 * its tools.
 */
import { useHead } from '@hamur/adapter-react'
import { Tabs } from '@hamur/ui-react/tabs'
import type { ReactNode } from 'react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { DocsLayout, useFrameworkParam, type TocItem } from '../components/DocsLayout'
import { Code } from '../components/LivePreview'
import { ScrollBox } from '../components/ScrollBox'
import '../lib/info-pages.css'

const MCP_URL = 'https://hamur.dev/api/mcp'

const DESCRIPTION =
  'Ask the component docs from your coding agent: the hamur MCP server, how to add it to Claude Code, Codex and Cursor, and its tools.'

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'MCP server', text: DESCRIPTION } }

const TOC: TocItem[] = [
  { id: 'what', label: 'What it is' },
  { id: 'add', label: 'Add it' },
  { id: 'tools', label: 'Tools' },
]

const CLIENTS: { id: string; label: string; lang: string; file?: string; note: string; code: string }[] = [
  {
    id: 'claude-code',
    label: 'Claude Code',
    lang: 'bash',
    note: 'Run this once in your terminal.',
    code: `claude mcp add --transport http hamur ${MCP_URL}`,
  },
  {
    id: 'codex',
    label: 'Codex',
    lang: 'toml',
    file: '~/.codex/config.toml',
    note: 'Add this to the Codex configuration file.',
    code: `[mcp_servers.hamur]\nurl = "${MCP_URL}"`,
  },
  {
    id: 'cursor',
    label: 'Cursor',
    lang: 'json',
    file: '.cursor/mcp.json',
    note: 'Add this to the project, or to ~/.cursor/mcp.json for every project.',
    code: JSON.stringify({ mcpServers: { hamur: { url: MCP_URL } } }, null, 2),
  },
]

const TOOLS: { name: string; input: ReactNode; answers: ReactNode }[] = [
  {
    name: 'search_components',
    input: (
      <>
        <code>query</code>, <code>limit?</code> (1 to 20, default 8)
      </>
    ),
    answers: (
      <>
        the best matching components, best first: <code>id</code>, <code>name</code>, <code>title</code>,{' '}
        <code>group</code>, <code>description</code>, <code>parts</code>, the <code>libraries</code> it has
        an example in, <code>path</code> and <code>url</code>
      </>
    ),
  },
  {
    name: 'get_component',
    input: (
      <>
        <code>component</code>, <code>library?</code>
      </>
    ),
    answers: (
      <>
        its API as the page lists it: the <code>import</code>, and for each part the element it renders,
        its <code>props</code> and <code>events</code> under the library&apos;s names, its data attributes
        and CSS variables
      </>
    ),
  },
  {
    name: 'get_example',
    input: (
      <>
        <code>component</code>, <code>library?</code>
      </>
    ),
    answers: (
      <>
        the example&apos;s <code>file</code>, <code>language</code> and <code>code</code>, as the page
        shows it
      </>
    ),
  },
  {
    name: 'get_install',
    input: (
      <>
        <code>library</code>, <code>component?</code>
      </>
    ),
    answers: (
      <>
        the <code>package</code> and the <code>command</code> that installs it; with a component, the{' '}
        <code>import</code> that brings it in
      </>
    ),
  },
  {
    name: 'search_docs',
    input: (
      <>
        <code>query</code>, <code>limit?</code> (1 to 20, default 8)
      </>
    ),
    answers: (
      <>
        the best matching sections of the component pages, best first, each with its page{' '}
        <code>path</code>, <code>title</code>, <code>section</code>, <code>url</code> and{' '}
        <code>score</code>
      </>
    ),
  },
  {
    name: 'get_page',
    input: (
      <>
        <code>path</code> (<code>/docs/dialog</code>, or the component&apos;s id), <code>library?</code>
      </>
    ),
    answers: (
      <>
        the page&apos;s <code>title</code> and its <code>markdown</code> in that library, as the
        page&apos;s Copy page action gives it
      </>
    ),
  },
  {
    name: 'list_api',
    input: (
      <>
        <code>symbol?</code> (<code>Dialog.Root</code>, or a component such as <code>Dialog</code>)
      </>
    ),
    answers: (
      <>
        where the API reference documents it: <code>symbol</code>, <code>component</code>,{' '}
        <code>path</code>, <code>anchor</code> and <code>url</code>; no <code>symbol</code> lists them all
      </>
    ),
  },
  {
    name: 'format_bug_report',
    input: (
      <>
        <code>title</code> and the fields of the bug form: <code>component</code>, <code>library</code>,{' '}
        <code>browser</code>, <code>reproduction</code>
      </>
    ),
    answers: (
      <>
        the <code>text</code> of the issue, a <code>link</code> that opens the form filled in, and in{' '}
        <code>paste</code> the fields that were too long for the link
      </>
    ),
  },
]

export default function Mcp() {
  useHead({ title: 'MCP server', meta: [{ name: 'description', content: DESCRIPTION }] })
  const [fw, setFramework] = useFrameworkParam()
  return (
    <DocsLayout
      framework={fw}
      onFrameworkChange={setFramework}
      toc={TOC}
      links={[{ href: GITHUB_URL, label: 'Source on GitHub', icon: 'code' }]}
    >
      <div className="ip-prose">
        <p className="u-row u-eyebrow">
          Agents <span aria-hidden="true">·</span> MCP
        </p>
        <h1 className="u-h1" data-size="big">
          MCP server
        </h1>
        <p className="u-lead" data-wide="">
          Your coding agent can ask these docs directly, instead of fetching pages.
        </p>

        <h2 id="what" className="u-h2">
          What it is
        </h2>
        <p className="u-p">
          The site answers the <a href="https://modelcontextprotocol.io">Model Context Protocol</a>{' '}
          at <code>{MCP_URL}</code>. It needs no sign-in.
        </p>

        <h2 id="add" className="u-h2">
          Add it
        </h2>
        <Tabs.Root defaultValue={CLIENTS[0].id}>
          <Tabs.List className="u-tabs" aria-label="Agent">
            {CLIENTS.map((c) => (
              <Tabs.Tab key={c.id} value={c.id} className="u-row u-tab">
                {c.label}
              </Tabs.Tab>
            ))}
            <Tabs.Indicator className="u-tabs-indicator" />
          </Tabs.List>
          {CLIENTS.map((c) => (
            <Tabs.Panel key={c.id} value={c.id}>
              <p className="u-p">
                {c.note}
                {c.file && (
                  <>
                    {' '}
                    File: <code>{c.file}</code>
                  </>
                )}
              </p>
              <Code code={c.code} lang={c.lang} />
            </Tabs.Panel>
          ))}
        </Tabs.Root>

        <h2 id="tools" className="u-h2">
          Tools
        </h2>
        <p className="u-p">
          Every tool only reads. <code>library</code> is <code>react</code>, <code>vue</code>,{' '}
          <code>svelte</code>, <code>solid</code>, <code>angular</code> or <code>web</code> (the custom
          elements of <code>@hamur/ui-web</code>). Left out, it is <code>react</code>.
        </p>
        <ScrollBox label="Tools">
        <table className="u-tbl">
          <caption className="sr">Tools</caption>
          <thead>
            <tr>
              <th scope="col">Tool</th>
              <th scope="col">Input</th>
              <th scope="col">Answers</th>
            </tr>
          </thead>
          <tbody>
            {TOOLS.map((t) => (
              <tr key={t.name}>
                <td>
                  <code>{t.name}</code>
                </td>
                <td className="cp-muted">{t.input}</td>
                <td className="cp-muted">{t.answers}</td>
              </tr>
            ))}
          </tbody>
        </table>
        </ScrollBox>
        <p className="u-p">
          A component is found by its id (<code>alert-dialog</code>), its name (<code>AlertDialog</code>,{' '}
          <code>Alert Dialog</code>) or its page (<code>/docs/alert-dialog</code>). An example that lives
          on another component&apos;s page, such as <code>filterable-menu</code>, is found by its own id.
        </p>
        <p className="u-p">
          <code>format_bug_report</code> sends nothing to GitHub and stores nothing. A bug report is
          public, so your agent shows you the text first and leaves out everything of your project; you
          open the link and send it yourself.
        </p>
      </div>
    </DocsLayout>
  )
}
