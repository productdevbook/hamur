/**
 * `/mcp`: the site's MCP server at `/api/mcp`. The wall asks it one of three questions, as an agent
 * would; then how to add it to a coding agent, its tools and what it is.
 */
import { useHead } from '@hamur/adapter-react'
import { Tabs } from '@hamur/ui-react/tabs'
import { useRef, useState, type ReactNode } from 'react'
import { GITHUB_URL } from '../../../ui-showcase/src/layout'
import { Cap } from '../components/Cap'
import { Highlighted } from '../components/Code'
import { useFrameworkParam } from '../components/links'
import { PageActions } from '../components/PageActions'
import { Case, CodeBlock, Command, Section, Wall } from '../components/parts'
import { ScrollBox } from '../components/ScrollBox'
import { withFramework } from '../components/Sections'
import { Article, Shell, type TocItem } from '../components/Shell'
import { askMcp, QUESTIONS } from '../lib/mcp-ask'
import { shownPageMarkdown } from '../lib/page-markdown'
import { useShortcuts } from '../lib/shortcuts'
import '../lib/docs-pages.css'

const MCP_URL = 'https://hamur.dev/api/mcp'

const DESCRIPTION =
  'Ask the component docs from your coding agent: the hamur MCP server, how to add it to Claude Code, Codex and Cursor, and its tools.'

/** What the page shares when its link is posted (`app.tsx`). */
export const meta = { share: { title: 'MCP server', text: DESCRIPTION } }

const TOC: TocItem[] = [
  { id: 'add', label: 'Add it' },
  { id: 'tools', label: 'Tools' },
  { id: 'what', label: 'What it is' },
]

const CLIENTS: {
  id: string
  label: string
  lang: string
  file?: string
  note: string
  code: string
}[] = [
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
        the best matching components, best first: <code>id</code>, <code>name</code>,{' '}
        <code>title</code>, <code>group</code>, <code>description</code>, <code>parts</code>, the{' '}
        <code>libraries</code> it has an example in, <code>path</code> and <code>url</code>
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
        its API as the page lists it: the <code>import</code>, and for each part the element it
        renders, its <code>props</code> and <code>events</code> under the library&apos;s names, its
        data attributes and CSS variables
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
        the example&apos;s <code>file</code>, <code>language</code> and <code>code</code>, as the
        page shows it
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
        the <code>package</code> and the <code>command</code> that installs it; with a component,
        the <code>import</code> that brings it in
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
        <code>path</code> (<code>/docs/dialog</code>, or the component&apos;s id),{' '}
        <code>library?</code>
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
        <code>path</code>, <code>anchor</code> and <code>url</code>; no <code>symbol</code> lists
        them all
      </>
    ),
  },
  {
    name: 'format_bug_report',
    input: (
      <>
        <code>title</code> and the fields of the bug form: <code>component</code>,{' '}
        <code>library</code>, <code>browser</code>, <code>reproduction</code>
      </>
    ),
    answers: (
      <>
        the <code>text</code> of the issue, a <code>link</code> that opens the form filled in, and
        in <code>paste</code> the fields that were too long for the link
      </>
    ),
  },
]

/** The questions, the key that asks, and the server's own answer. */
function Ask() {
  const board = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState(0)
  const [answer, setAnswer] = useState('')
  const [said, setSaid] = useState('')
  const turn = useRef(0)
  const { tool, args } = QUESTIONS[at]
  const pick = (next: number) => {
    turn.current++
    setAt(next)
    setAnswer('')
    setSaid('')
  }
  const ask = async (question: number) => {
    pick(question)
    const mine = turn.current
    setAnswer('Asking…')
    const { text, ok } = await askMcp(QUESTIONS[question])
    if (mine !== turn.current) return
    setAnswer(text)
    setSaid(ok ? `${QUESTIONS[question].tool} answered` : 'No answer')
  }
  useShortcuts(board, (key) => {
    if (key !== 'Enter') return false
    const focused = document.activeElement
    const question = focused?.closest<HTMLElement>('[data-question]')?.dataset.question
    if (!question && focused?.matches('a, button, summary')) return false
    void ask(question ? Number(question) : at)
    return true
  })
  return (
    <Case join ref={board} className="dp-ask">
      <div className="dp-questions" role="group" aria-label="Question">
        {QUESTIONS.map((question, i) => (
          <button
            key={question.text}
            type="button"
            data-question={i}
            aria-pressed={i === at}
            onClick={() => pick(i)}
          >
            {question.text}
          </button>
        ))}
      </div>
      <Cap
        name="Enter"
        data-key="Enter"
        size={62}
        width={2.4}
        lit
        aria-label="Enter: ask"
        onClick={() => void ask(at)}
      />
      <div className="dp-answer">
        <p>
          <b>{tool}</b> <code>{JSON.stringify(args)}</code>
        </p>
        <pre tabIndex={0} role="region" aria-label="Answer">
          {answer || 'Press Enter to ask.'}
        </pre>
        <span role="status" className="sr">
          {said}
        </span>
      </div>
    </Case>
  )
}

/** The clients' files have no grammar here: they show plain, with no highlighter in the browser. */
const PLAIN = {}

export default function Mcp() {
  useHead({ title: 'MCP server', meta: [{ name: 'description', content: DESCRIPTION }] })
  const framework = useFrameworkParam()
  const [fw] = framework
  return (
    <Shell area="docs" framework={framework}>
      <Wall
        crumb={<a href={withFramework('/docs', fw.id)}>Docs</a>}
        title="Let your agent ask"
        lead="Your coding agent can ask these docs directly, instead of fetching pages. Pick a question and press Enter."
        actions={<PageActions markdown={shownPageMarkdown} />}
      >
        <Ask />
      </Wall>
      <Article
        toc={TOC}
        links={[
          { href: GITHUB_URL, label: 'Source on GitHub' },
          { href: `${GITHUB_URL}/issues/new`, label: 'Report an issue' },
        ]}
      >
        <Section id="add" title="Add it">
          <Highlighted.Provider value={PLAIN}>
            <Tabs.Root defaultValue={CLIENTS[0].id}>
              <Tabs.List className="u-tabs" aria-label="Agent">
                {CLIENTS.map((c) => (
                  <Tabs.Tab key={c.id} value={c.id} className="u-tab">
                    {c.label}
                  </Tabs.Tab>
                ))}
              </Tabs.List>
              {CLIENTS.map((c) => (
                <Tabs.Panel key={c.id} value={c.id} keepMounted className="dp-client">
                  <h3 className="sr">{c.label}</h3>
                  <p>{c.note}</p>
                  {c.file ? (
                    <CodeBlock code={c.code} lang={c.lang} name={c.file} />
                  ) : (
                    <Command command={c.code} />
                  )}
                </Tabs.Panel>
              ))}
            </Tabs.Root>
          </Highlighted.Provider>
        </Section>

        <Section id="tools" title="Tools">
          <p>
            Every tool only reads. <code>library</code> is <code>react</code>, <code>vue</code>,{' '}
            <code>svelte</code>, <code>solid</code>, <code>angular</code> or <code>web</code> (the
            custom elements of <code>@hamur/ui-web</code>). Left out, it is <code>react</code>.
          </p>
          <ScrollBox label="The tools, their input and answers">
            <table className="u-tbl dp-names dp-tools">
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
                    <th scope="row">
                      <code>{t.name}</code>
                    </th>
                    <td>{t.input}</td>
                    <td>{t.answers}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </ScrollBox>
          <p>
            A component is found by its id (<code>alert-dialog</code>), its name (
            <code>AlertDialog</code>, <code>Alert Dialog</code>) or its page (
            <code>/docs/alert-dialog</code>). An example that lives on another component&apos;s
            page, such as <code>filterable-menu</code>, is found by its own id.
          </p>
          <p>
            <code>format_bug_report</code> sends nothing to GitHub and stores nothing. A bug report
            is public, so your agent shows you the text first and leaves out everything of your
            project; you open the link and send it yourself.
          </p>
        </Section>

        <Section id="what" title="What it is">
          <p>
            The site answers the{' '}
            <a href="https://modelcontextprotocol.io">Model Context Protocol</a> at{' '}
            <code>{MCP_URL}</code>. It needs no sign-in.
          </p>
        </Section>
        <nav aria-label="Docs" className="u-pager">
          <a href={withFramework('/handbook/quick-start', fw.id)} rel="prev">
            <span>Previous</span>
            Quick start
          </a>
          <a href={withFramework('/compare', fw.id)} rel="next">
            <span>Next</span>
            Compare
          </a>
        </nav>
      </Article>
    </Shell>
  )
}
