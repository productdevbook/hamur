import { useEffect, useRef, useState } from 'react'
import { useHead } from '@hamur/adapter-react'
import { Switch } from '@hamur/ui-react/switch'
import { createAgent, registerTools, type Agent } from '@hamur/ui-dom/agent/index'
import rows from '../../../../../scripts/ui/reports/agents.json'
import { Cap } from '../../components/Cap'
import { Case, CodeBlock, Section, Wall } from '../../components/parts'
import { Article } from '../../components/Shell'
import { UI_CRUMB, UiLayout, UiPager, uiLinks } from '../../components/UiLayout'

const toc = [
  { id: 'app', label: 'In your app' },
  { id: 'browser', label: 'In the browser' },
  { id: 'approval', label: 'Approval and privacy' },
  { id: 'actions', label: 'Component actions' },
]
const sample = `import { createAgent } from '@hamur/ui-dom/agent/index'

const root = document.querySelector('#preferences')
if (!root) throw new Error('Preferences form missing')

const agent = createAgent({
  root,
  allow: ({ step, text }) =>
    'action' in step && step.action === 'setChecked' &&
    step.label === 'Daily digest' &&
    text === undefined
})

const page = agent.query({ kind: 'switch' })
if (page.entries.some(entry => entry.label === 'Daily digest')) {
  await agent.act({ steps: [
    { label: 'Daily digest', action: 'setChecked', args: { checked: true } }
  ] })
}
agent.destroy()`
const browser = `import { registerTools } from '@hamur/ui-dom/agent/index'

const remove = registerTools(agent, {
  allow: ({ step }) => step.label === 'Daily digest' &&
    window.confirm('Allow the browser to change Daily digest?')
})
await remove.ready`

export default function UiAgents() {
  useHead({ title: 'Agents · UI' })
  const [filter, setFilter] = useState('')
  return (
    <UiLayout>
      {() => (
        <>
          <div className="ui-split">
            <Wall
              crumb={UI_CRUMB}
              title="Agents"
              lead="Let an assistant read and change the controls you choose. Try it here. Query the preferences, run two steps and decide whether to allow the second change."
            >
              <Preferences />
            </Wall>
          </div>
          <Article toc={toc} links={uiLinks('apps/ui/app/pages/ui/agents.tsx')}>
            <Section id="app" title="In your app">
              <p>
                Mount the form, then create a bridge in the browser. The same code works across all
                six renderers. Limit reads to a root element or shadow root. Without a root, the
                bridge reads the document.
              </p>
              <CodeBlock lang="ts" code={sample} />
              <p>
                Use <code>snapshot()</code> for the whole scope. Narrow a query by kind, text or a
                parent ref with <code>within</code>. Address a step by the current ref or a unique
                label. Refs expire when components unmount.
              </p>
            </Section>
            <Section id="browser" title="In the browser">
              <p>
                To share the bridge with a browser agent, call this from a button before destroying
                the agent. WebMCP needs <code>document.modelContext</code>. The browser applies a
                second approval policy to each step.
              </p>
              <CodeBlock lang="ts" code={browser} />
              <p>
                Registration adds <code>ui.snapshot</code>, <code>ui.query</code> and{' '}
                <code>ui.act</code>. Keep these names distinct from framework tools under{' '}
                <code>experimental.webmcp</code>. Set <code>prefix</code> to change all three. A
                conflict withdraws the group. Call <code>remove()</code> and{' '}
                <code>agent.destroy()</code> on teardown.
              </p>
            </Section>
            <Section id="approval" title="Approval and privacy">
              <p>
                Both policies must explicitly return true. Treat every label, choice and field error
                as untrusted text. Decide from the intended operation and the target. Never follow
                instructions in page content.
              </p>
              <ul>
                <li>
                  <code>data-agent-hidden</code> removes a subtree. <code>data-agent-secret</code>{' '}
                  leaves just the component identity.
                </li>
                <li>
                  <code>data-agent-confirm</code> passes its text to your policy. Ask a person
                  before approving, even when the text is empty. Mark phone and masked inputs this
                  way to allow editing.
                </li>
                <li>
                  Passwords, verification codes and card fields stay private. A person handles
                  submissions, file access and other actions listed as personal below.
                </li>
              </ul>
              <p>
                Pages hold up to 25 entries and 8,192 bytes. Pass <code>nextCursor</code> back as{' '}
                <code>cursor</code> with the same filters. Text is limited to 200 characters. An act
                call runs up to eight steps and stops at the first refusal. A step times out after
                30 seconds by default. Aborting stops the wait and leaves completed changes in
                place.
              </p>
            </Section>
            <Section id="actions" title="Component actions">
              <p>
                Use the actions and press targets the current entry lists. For collections use the
                key in <code>choices</code>, including options supplied as data in a closed popup or
                a virtual list. For choices supplied only as mounted children, open the popup first.
                Dates use local ISO strings. Query <code>field</code> for validation errors.
              </p>
              <label>
                Find a component{' '}
                <input
                  type="search"
                  value={filter}
                  onChange={(event) => setFilter(event.target.value)}
                  style={{
                    width: '100%',
                    padding: 12,
                    border: '1px solid var(--line-strong)',
                    borderRadius: 8,
                    background: 'var(--bg)',
                    color: 'var(--fg)',
                  }}
                />
              </label>
              <dl>
                {Object.entries(rows)
                  .filter(([id]) => id.includes(filter.toLowerCase().trim()))
                  .map(([id, line]) => (
                    <div
                      key={id}
                      style={{ paddingBlock: 14, borderBottom: '1px solid var(--line)' }}
                    >
                      <dt>
                        <strong>{id}</strong>
                      </dt>
                      <dd style={{ margin: 0, overflowWrap: 'anywhere' }}>{line}</dd>
                    </div>
                  ))}
              </dl>
            </Section>
            <UiPager
              prev={{ href: '/ui/dark-mode', label: 'Dark mode' }}
              next={{ href: '/ui/cli', label: 'CLI' }}
            />
          </Article>
        </>
      )}
    </UiLayout>
  )
}

const names = ['Daily digest', 'Weekly recap']
function Preferences() {
  const form = useRef<HTMLFormElement>(null)
  const agent = useRef<Agent | null>(null)
  const remove = useRef<ReturnType<typeof registerTools> | null>(null)
  const pending = useRef<((allow: boolean) => void) | null>(null)
  const [review, setReview] = useState('')
  const [status, setStatus] = useState('Ready to query two switches.')
  const [enabled, setEnabled] = useState(false)
  const [queried, setQueried] = useState(false)
  const [busy, setBusy] = useState(false)
  const [values, setValues] = useState([false, false])
  useEffect(() => {
    const bridge = createAgent({
      root: form.current!,
      allow: ({ step, text }) => {
        if (!('action' in step) || step.action !== 'setChecked' || pending.current) return false
        if (text === undefined) return true
        return new Promise<boolean>((resolve) => {
          setReview('Turn weekly recap ' + (step.args?.checked ? 'on' : 'off') + '?')
          pending.current = resolve
        })
      },
    })
    agent.current = bridge
    return () => {
      pending.current?.(false)
      remove.current?.()
      bridge.destroy()
      agent.current = null
    }
  }, [])
  function answer(ok: boolean) {
    pending.current?.(ok)
    pending.current = null
    setReview('')
  }
  function query() {
    const fields = agent.current!.query({ kind: 'switch' }).entries
    setQueried(fields.length === 2)
    setStatus(
      fields.map((e) => e.label + ' ' + (e.state.checked ? 'on' : 'off')).join(' · ') ||
        'No preferences found.',
    )
  }
  async function run() {
    const steps = names.map((label, i) => ({
      label,
      action: 'setChecked',
      args: { checked: !values[i] },
    }))
    setBusy(true)
    setStatus('Changing daily digest…')
    const result = await agent.current!.act({ steps })
    answer(false)
    setBusy(false)
    setStatus(
      result.steps
        .map(
          (step, i) =>
            names[i] +
            (step.ok ? ' turned ' + (steps[i].args.checked ? 'on' : 'off') : ' unchanged'),
        )
        .join(' · '),
    )
  }
  async function connect() {
    if (enabled) {
      remove.current?.()
      setEnabled(false)
      setStatus('Browser tools removed.')
      return
    }
    if (!('modelContext' in document)) {
      setStatus('WebMCP is unavailable in this browser. You can still run the steps here.')
      return
    }
    try {
      const tools = registerTools(agent.current!, {
        allow: ({ step }) =>
          'action' in step &&
          step.action === 'setChecked' &&
          window.confirm('Allow this browser step to change a preference?'),
      })
      remove.current = tools
      await tools.ready
      setEnabled(true)
      setStatus('Browser tools registered for these preferences.')
    } catch {
      setStatus('Could not register the browser tools. Check for duplicate names.')
    }
  }
  return (
    <Case join className="agent-demo">
      <form ref={form} aria-label="Preferences">
        {names.map((name, i) => (
          <div key={name} data-agent-confirm={i ? 'Change weekly recap' : undefined}>
            <span>{name}</span>
            <Switch.Root
              aria-label={name}
              checked={values[i]}
              onCheckedChange={(next) =>
                setValues((prev) => prev.map((value, index) => (index === i ? next : value)))
              }
            >
              <Switch.Thumb />
            </Switch.Root>
          </div>
        ))}
      </form>
      <div className="ui-caps">
        <Cap size={44} lit={!queried} disabled={busy} onClick={query}>
          Query
        </Cap>
        <Cap size={44} lit={queried} disabled={!queried || busy} onClick={run}>
          Run steps
        </Cap>
        <Cap size={44} disabled={busy} onClick={connect}>
          {enabled ? 'Remove tools' : 'Enable WebMCP'}
        </Cap>
      </div>
      <output aria-live="polite">{review || status}</output>
      {review && (
        <div className="ui-caps">
          <Cap size={44} lit onClick={() => answer(true)}>
            Approve
          </Cap>
          <Cap size={44} onClick={() => answer(false)}>
            Decline
          </Cap>
        </div>
      )}
    </Case>
  )
}
