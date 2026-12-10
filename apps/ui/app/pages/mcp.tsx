/**
 * `/mcp`: the site's MCP server at `/api/mcp`, what it is, how to add it to a coding agent and
 * its tools.
 */
import { useHead } from '@hamur/adapter-react'
import { Tabs } from '@hamur/ui-react/tabs'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { DocsLayout, useFrameworkParam, type TocItem } from '../components/DocsLayout'
import { Code } from '../components/LivePreview'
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

export default function Mcp() {
  useHead({ title: 'MCP server · hamur', meta: [{ name: 'description', content: DESCRIPTION }] })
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
        <p className="u-p">[tool list: to be filled in]</p>
      </div>
    </DocsLayout>
  )
}
