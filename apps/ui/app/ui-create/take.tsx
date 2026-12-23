/** The ways a theme goes into an app, and the way one comes back from its code. */
import { Button } from '@hamur/ui-react/button'
import { Tabs } from '@hamur/ui-react/tabs'
import { useState } from 'react'
import { frameworks, type FrameworkInfo } from '../../../ui-showcase/src/shared'
import { CodeBlock } from '../components/parts'
import { useCopyText } from '../components/Toasts'
import { byBoardOrder } from '../lib/live'
import {
  HAMUR,
  MANAGERS,
  appNameOf,
  codeOf,
  componentsCommand,
  cssOf,
  extrasOf,
  hamurCommand,
  hamurDirOf,
  newAppCommand,
  parseCode,
  startsOf,
  themeCommand,
  type Config,
  type CreateData,
  type Part,
} from '../lib/ui-create'

export function Segments<T extends string | number>({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: readonly (readonly [value: T, label: string])[]
  value: T | null
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="uc-segments">
      {options.map(([id, text]) => (
        <button key={id} type="button" aria-pressed={id === value} onClick={() => onChange(id)}>
          {text}
        </button>
      ))}
    </div>
  )
}

function Line({ text, label }: { text: string; label: string }) {
  const copy = useCopyText()
  return (
    <div className="uc-line">
      <code>{text}</code>
      <Button className="uc-button" onClick={() => void copy(text, `${label} copied`)}>
        Copy
      </Button>
    </div>
  )
}

const PARTS: [Part, string, string][] = [
  [
    'all',
    'Everything',
    'Colors, fonts, radius, style and menus. Add components from the same address to get the icons.',
  ],
  ['colors', 'Colors only', 'The color tokens and nothing else. Your components stay as they are.'],
  ['fonts', 'Fonts only', 'The heading and text fonts. Your components stay as they are.'],
]

/** The New app tab: what to start with, and the commands for it. */
function NewProject({
  config,
  data,
  fw,
  manager,
  themeLine,
}: {
  config: Config
  data: CreateData
  fw: FrameworkInfo
  manager: number
  themeLine: string
}) {
  const [picked, setPicked] = useState(HAMUR.id)
  const [typed, setTyped] = useState('my-app')
  const [wanted, setWanted] = useState<string[]>([])
  const starts = startsOf(fw.id)
  const start = starts.find(({ id }) => id === picked) ?? HAMUR
  const name = appNameOf(typed)
  const extras = extrasOf(fw.id, data)
  const modules = extras.map(([id]) => id).filter((id) => wanted.includes(id))
  const tool = MANAGERS[manager][0]
  return (
    <>
      <h3>Start with</h3>
      <div role="group" aria-label="Start with" className="uc-starts">
        {starts.map(({ id, name: label, note }) => (
          <button
            key={id}
            type="button"
            aria-pressed={id === start.id}
            onClick={() => setPicked(id)}
          >
            <b>{label}</b>
            <small>{id === HAMUR.id ? '1 step' : '3 steps'}</small>
            <span>{note}</span>
          </button>
        ))}
      </div>
      <label className="uc-field">
        Project name
        <input
          className="uc-input uc-name"
          value={typed}
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => setTyped(event.currentTarget.value)}
        />
      </label>
      {start === HAMUR ? (
        <>
          {extras.length > 0 && (
            <>
              <h3>Add what you need</h3>
              <div role="group" aria-label="Add what you need" className="uc-extras">
                {extras.map(([id, label, note]) => (
                  <button
                    key={id}
                    type="button"
                    title={note}
                    aria-pressed={wanted.includes(id)}
                    onClick={() =>
                      setWanted(
                        wanted.includes(id) ? wanted.filter((one) => one !== id) : [...wanted, id],
                      )
                    }
                  >
                    {label}
                  </button>
                ))}
              </div>
            </>
          )}
          <h3>Run this</h3>
          <Line text={hamurCommand(config, fw.id, name, modules, manager)} label="Command" />
          <p className="uc-note">
            Tailwind CSS, the component setup and this theme are in the app when it opens. It needs{' '}
            <a href="https://bun.sh">Bun</a>.
            {modules.includes('mail') && (
              <>
                {' '}
                <code>hamur dev</code> keeps the mails in a folder; set <code>mail.transport</code>{' '}
                in <code>hamur.config.ts</code> before the first build.
              </>
            )}
          </p>
          <Line text={`cd ${name} && ${tool} run dev`} label="Command" />
          <h3>Add components as you need them</h3>
          <Line
            text={componentsCommand(
              config,
              ['button', 'card'],
              fw.id,
              manager,
              data,
              hamurDirOf(fw.id),
            )}
            label="Command"
          />
        </>
      ) : (
        <>
          <h3>1. Create the app</h3>
          <Line text={newAppCommand(start, name, manager, data)} label="Command" />
          <h3>2. Set it up</h3>
          <p className="uc-note">
            Tailwind CSS, the headless package and components.json:{' '}
            <a href="/ui/installation">Installation</a> has the steps for {start.name}.
          </p>
          <h3>3. Add the theme</h3>
          <Line text={themeLine} label="Command" />
        </>
      )}
    </>
  )
}

/** The theme's code, and the ways into an app: a new one, one the reader has, CSS, a prompt. */
export function TakeIt({
  config,
  data,
  fw,
  onFramework,
  manager,
  onManager,
}: {
  config: Config
  data: CreateData
  fw: FrameworkInfo
  onFramework: (id: string) => void
  manager: number
  onManager: (manager: number) => void
}) {
  const [tab, setTab] = useState('new')
  const [part, setPart] = useState<Part>('all')
  const copy = useCopyText()
  const command = themeCommand(config, fw.id, manager, data, 'all')
  const css = tab === 'css' ? cssOf(config, data) : ''
  const prompt = [
    `Use the hamur registry for this ${fw.label} app.`,
    '',
    `1. Follow ${data.origin}/ui/installation if components.json is missing.`,
    `2. Add the theme: ${command}`,
    "3. Add components from the address the theme's notes name, as the app needs them. Keep the theme tokens; do not write colors by hand.",
  ].join('\n')
  const pickers = (
    <div className="uc-pickers">
      <Segments
        label="Framework"
        options={byBoardOrder(frameworks).map((f) => [f.id as string, f.label] as const)}
        value={fw.id as string}
        onChange={onFramework}
      />
      <Segments
        label="Package manager"
        options={MANAGERS.map(([name], at) => [at, name] as const)}
        value={manager}
        onChange={onManager}
      />
    </div>
  )
  const setup = (
    <p className="uc-note">
      The command needs an app set up for the CLI: <a href="/ui/installation">Installation</a> has
      the steps for {fw.label}.
      {fw.id === 'vue' && (
        <>
          {' '}
          A Hamur app takes the Vue items from <code>/r/{hamurDirOf(fw.id)}/</code> in place of{' '}
          <code>/r/vue/</code>.
        </>
      )}
    </p>
  )
  return (
    <section className="uc-take" aria-labelledby="uc-take" data-ui-create-take="">
      <div>
        <h2 id="uc-take">Take it with you</h2>
        <p className="u-lead">
          The code <code>{codeOf(config)}</code> is the whole theme. The same code always gives the
          same theme.
        </p>
        <Line text={`${data.origin}/ui/create?c=${codeOf(config)}`} label="Link" />
      </div>
      <Tabs.Root value={tab} onValueChange={(value) => setTab(String(value))}>
        <Tabs.List className="u-tabs" aria-label="How to use it">
          {[
            ['new', 'New app'],
            ['old', 'The app I have'],
            ['css', 'CSS'],
            ['prompt', 'Prompt'],
          ].map(([value, text]) => (
            <Tabs.Tab key={value} value={value} className="u-tab">
              {text}
            </Tabs.Tab>
          ))}
        </Tabs.List>
        <Tabs.Panel value="new" className="uc-panel">
          {pickers}
          <NewProject config={config} data={data} fw={fw} manager={manager} themeLine={command} />
        </Tabs.Panel>
        <Tabs.Panel value="old" className="uc-panel">
          {pickers}
          <Segments
            label="What to add"
            options={PARTS.map(([id, text]) => [id, text] as const)}
            value={part}
            onChange={setPart}
          />
          <p className="uc-note">{PARTS.find(([id]) => id === part)![2]}</p>
          <Line text={themeCommand(config, fw.id, manager, data, part)} label="Command" />
          {setup}
        </Tabs.Panel>
        <Tabs.Panel value="css" className="uc-panel">
          <p className="uc-note">The same theme as a stylesheet, to paste into your app.</p>
          <CodeBlock code={css} lang="css" name="app.css" />
        </Tabs.Panel>
        <Tabs.Panel value="prompt" className="uc-panel">
          {pickers}
          <div className="uc-panel-head">
            <p className="uc-note">For a coding agent in your project.</p>
            <Button className="uc-button" onClick={() => void copy(prompt, 'Prompt copied')}>
              Copy prompt
            </Button>
          </div>
          <pre className="uc-source" tabIndex={0}>
            {prompt}
          </pre>
        </Tabs.Panel>
      </Tabs.Root>
    </section>
  )
}

/** A theme from its code, or from a link or a command that has it. */
export function OpenCode({ onPick }: { onPick: (config: Config) => void }) {
  const [text, setText] = useState('')
  const config = parseCode(text)
  const bad = text.trim() !== '' && !config
  return (
    <form
      className="uc-open"
      onSubmit={(event) => {
        event.preventDefault()
        if (config) onPick(config)
      }}
    >
      <label htmlFor="uc-open">A code, a link or a command</label>
      <div>
        <input
          id="uc-open"
          className="uc-input"
          value={text}
          spellCheck={false}
          autoComplete="off"
          placeholder="a00030002000"
          aria-invalid={bad || undefined}
          aria-describedby={bad ? 'uc-open-note' : undefined}
          onChange={(event) => setText(event.currentTarget.value)}
        />
        <Button type="submit" className="uc-button" disabled={!config}>
          Open
        </Button>
      </div>
      {bad && (
        <p id="uc-open-note" className="uc-note" data-bad="">
          There is no theme code in this text.
        </p>
      )}
    </form>
  )
}
